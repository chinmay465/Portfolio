// Runs DeepFilterNet3's three networks with ONNX Runtime's C API. Uses the copy of ONNX Runtime
// that sherpa-onnx brings, so the app carries it only once.
#include <jni.h>
#include <stdlib.h>
#include <string.h>

#include "onnxruntime_c_api.h"

typedef struct {
  OrtEnv *env;
  OrtSessionOptions *options;
  OrtMemoryInfo *memory;
  OrtSession *encoder, *gains, *filters;
} Net;

static const OrtApi *ort;

// Throws a Java exception and returns 1 if the call failed.
static int failed(JNIEnv *java, OrtStatus *status) {
  if (!status) return 0;
  jclass type = (*java)->FindClass(java, "java/lang/IllegalStateException");
  if (type && !(*java)->ExceptionCheck(java)) (*java)->ThrowNew(java, type, ort->GetErrorMessage(status));
  ort->ReleaseStatus(status);
  return 1;
}

static int open_model(JNIEnv *java, Net *net, jbyteArray model, OrtSession **session) {
  jsize size = (*java)->GetArrayLength(java, model);
  jbyte *bytes = (*java)->GetByteArrayElements(java, model, NULL);
  if (!bytes) return 1;
  OrtStatus *status = ort->CreateSessionFromArray(net->env, bytes, (size_t)size, net->options, session);
  (*java)->ReleaseByteArrayElements(java, model, bytes, JNI_ABORT);
  return failed(java, status);
}

static void release(Net *net) {
  if (net->filters) ort->ReleaseSession(net->filters);
  if (net->gains) ort->ReleaseSession(net->gains);
  if (net->encoder) ort->ReleaseSession(net->encoder);
  if (net->memory) ort->ReleaseMemoryInfo(net->memory);
  if (net->options) ort->ReleaseSessionOptions(net->options);
  if (net->env) ort->ReleaseEnv(net->env);
  free(net);
}

// Copies a network's output into a Java array, which has to be exactly its size.
static int copy_out(JNIEnv *java, const OrtValue *value, jfloatArray to) {
  OrtTensorTypeAndShapeInfo *info = NULL;
  size_t count = 0;
  if (failed(java, ort->GetTensorTypeAndShape(value, &info))) return 1;
  OrtStatus *status = ort->GetTensorShapeElementCount(info, &count);
  ort->ReleaseTensorTypeAndShapeInfo(info);
  if (failed(java, status)) return 1;
  if (count != (size_t)(*java)->GetArrayLength(java, to)) {
    return failed(java, ort->CreateStatus(ORT_FAIL, "The model gave an unexpected amount of data"));
  }
  float *data = NULL;
  if (failed(java, ort->GetTensorMutableData((OrtValue *)value, (void **)&data))) return 1;
  (*java)->SetFloatArrayRegion(java, to, 0, (jsize)count, data);
  return 0;
}

JNIEXPORT jlong JNICALL Java_com_chinmay465_nivant_audio_NativeDeepFilterNet_open(
    JNIEnv *java, jobject self, jbyteArray encoder, jbyteArray gains, jbyteArray filters) {
  (void)self;
  ort = OrtGetApiBase()->GetApi(ORT_API_VERSION);
  Net *net = calloc(1, sizeof(Net));
  if (!net) return 0;
  // The parts of the sound run side by side; one thread each is the fastest way to use them.
  if (failed(java, ort->CreateEnv(ORT_LOGGING_LEVEL_WARNING, "nivant", &net->env)) ||
      failed(java, ort->CreateSessionOptions(&net->options)) ||
      failed(java, ort->SetIntraOpNumThreads(net->options, 1)) ||
      failed(java, ort->SetInterOpNumThreads(net->options, 1)) ||
      failed(java, ort->SetSessionGraphOptimizationLevel(net->options, ORT_ENABLE_ALL)) ||
      failed(java, ort->CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &net->memory)) ||
      open_model(java, net, encoder, &net->encoder) || open_model(java, net, gains, &net->gains) ||
      open_model(java, net, filters, &net->filters)) {
    release(net);
    return 0;
  }
  return (jlong)(intptr_t)net;
}

JNIEXPORT void JNICALL Java_com_chinmay465_nivant_audio_NativeDeepFilterNet_run(
    JNIEnv *java, jobject self, jlong handle, jfloatArray erb, jfloatArray spec, jint frames, jfloatArray gains_out,
    jfloatArray filters_out) {
  (void)self;
  Net *net = (Net *)(intptr_t)handle;
  const char *encoder_in[] = {"feat_erb", "feat_spec"};
  const char *encoder_out[] = {"emb", "e3", "e2", "e1", "e0", "c0"};
  const char *gains_in[] = {"emb", "e3", "e2", "e1", "e0"};
  const char *filters_in[] = {"emb", "c0"};
  const char *gains_name[] = {"m"};
  const char *filters_name[] = {"coefs"};
  const int64_t erb_shape[] = {1, 1, frames, 32};
  const int64_t spec_shape[] = {1, 2, frames, 96};

  OrtValue *in[2] = {NULL, NULL};
  OrtValue *seen[6] = {NULL, NULL, NULL, NULL, NULL, NULL};
  OrtValue *gains = NULL, *filters = NULL;
  jfloat *erb_data = (*java)->GetFloatArrayElements(java, erb, NULL);
  jfloat *spec_data = (*java)->GetFloatArrayElements(java, spec, NULL);
  if (erb_data && spec_data &&
      !failed(java, ort->CreateTensorWithDataAsOrtValue(net->memory, erb_data, sizeof(float) * 32 * (size_t)frames,
                                                        erb_shape, 4, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &in[0])) &&
      !failed(java, ort->CreateTensorWithDataAsOrtValue(net->memory, spec_data, sizeof(float) * 192 * (size_t)frames,
                                                        spec_shape, 4, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &in[1])) &&
      !failed(java, ort->Run(net->encoder, NULL, encoder_in, (const OrtValue *const *)in, 2, encoder_out, 6, seen)) &&
      !failed(java, ort->Run(net->gains, NULL, gains_in, (const OrtValue *const *)seen, 5, gains_name, 1, &gains))) {
    const OrtValue *last[] = {seen[0], seen[5]};
    if (!failed(java, ort->Run(net->filters, NULL, filters_in, last, 2, filters_name, 1, &filters)) &&
        !copy_out(java, gains, gains_out)) {
      copy_out(java, filters, filters_out);
    }
  }
  if (filters) ort->ReleaseValue(filters);
  if (gains) ort->ReleaseValue(gains);
  for (int i = 0; i < 6; i++) if (seen[i]) ort->ReleaseValue(seen[i]);
  for (int i = 0; i < 2; i++) if (in[i]) ort->ReleaseValue(in[i]);
  if (erb_data) (*java)->ReleaseFloatArrayElements(java, erb, erb_data, JNI_ABORT);
  if (spec_data) (*java)->ReleaseFloatArrayElements(java, spec, spec_data, JNI_ABORT);
}

JNIEXPORT void JNICALL Java_com_chinmay465_nivant_audio_NativeDeepFilterNet_close(JNIEnv *java, jobject self,
                                                                                  jlong handle) {
  (void)java;
  (void)self;
  if (handle) release((Net *)(intptr_t)handle);
}
