cmake_minimum_required(VERSION 3.22)
project(nivant C)

# Both come from `npm run engine`: the header, and the library sherpa-onnx ships.
add_library(onnxruntime SHARED IMPORTED)
set_target_properties(onnxruntime PROPERTIES
  IMPORTED_LOCATION ${CMAKE_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libonnxruntime.so
  IMPORTED_NO_SONAME OFF)

add_library(nivant-net SHARED deepfilternet.c)
target_include_directories(nivant-net PRIVATE onnxruntime)
target_compile_options(nivant-net PRIVATE -O2 -Wall -Wextra)
target_link_libraries(nivant-net onnxruntime)
target_link_options(nivant-net PRIVATE -Wl,-z,max-page-size=16384)
