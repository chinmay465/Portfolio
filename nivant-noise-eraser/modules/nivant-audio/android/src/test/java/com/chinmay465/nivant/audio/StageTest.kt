package com.chinmay465.nivant.audio

import org.junit.Assert.assertEquals
import org.junit.Assert.fail
import org.junit.Test

class StageTest {
  @Test fun worksInOrder() {
    val done = ArrayList<Int>()
    Stage("test", 4).use { stage ->
      for (i in 0 until 500) stage.give { done += i }
      stage.finish()
    }
    assertEquals((0 until 500).toList(), done)
  }

  @Test fun passesOnWhatWentWrong() {
    Stage("test", 2).use { stage ->
      try {
        repeat(50) { stage.give { throw IllegalStateException("broken") } }
        stage.finish()
        fail("No error")
      } catch (e: IllegalStateException) {
        assertEquals("broken", e.message)
      }
    }
  }
}
