package expo.modules.voice

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.net.Uri
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.concurrent.thread
import kotlin.math.sqrt

private const val RATE = 16_000
private const val FRAME = 640 // 20 ms of 16-bit sound
private const val LOUD = 0.01f
private const val PAUSE = 700L // Shorter gaps than this are pauses inside a sentence.

class MicrophoneException : CodedException("The microphone could not start")

class VoiceModule : Module() {
  private var call: VoiceSession? = null

  override fun definition() = ModuleDefinition {
    Name("Voice")
    Events("onSound", "onInterrupted")

    AsyncFunction("start") { recording: String ->
      call?.stop()
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val session = VoiceSession(
        context, File(requireNotNull(Uri.parse(recording).path)),
        { audio, level, ai -> sendEvent("onSound", mapOf("audio" to audio, "level" to level, "ai" to ai)) },
        { sendEvent("onInterrupted", emptyMap<String, Any>()) },
      )
      session.start()
      call = session
    }
    Function("play") { audio: String -> call?.play(Base64.decode(audio, Base64.DEFAULT)) }
    Function("interrupt") { call?.interrupt() }
    Function("isPlaying") { call?.isPlaying ?: false }
    Function("setSpeaker") { on: Boolean -> call?.setSpeaker(on) ?: true }
    Function("isSpeaker") { call?.isSpeaker ?: true }
    AsyncFunction("stop") {
      call?.stop()
      call = null
    }
    OnDestroy {
      call?.stop()
      call = null
    }
  }
}

/**
 * The microphone is the clock. For every 20 ms it gives, 20 ms of the AI's voice is played,
 * and both are saved together, so the recording stays in step with the call.
 */
private class VoiceSession(context: Context, private val recording: File, private val onSound: (String, Float, Boolean) -> Unit, private val onInterrupted: () -> Unit) {
  private val audio = context.getSystemService(AudioManager::class.java)
  private val waiting = ConcurrentLinkedQueue<ByteArray>()
  private var worker: Thread? = null
  private var focus: AudioFocusRequest? = null
  @Volatile private var running = false
  @Volatile private var interrupted = false
  @Volatile private var lastLoud = 0L

  private val aiSpeaking get() = System.currentTimeMillis() - lastLoud < PAUSE
  val isPlaying get() = aiSpeaking || waiting.any { piece -> piece.any { it.toInt() != 0 } }

  fun play(sound: ByteArray) { if (running) waiting.add(sound) }
  fun interrupt() { waiting.clear(); interrupted = true }

  @SuppressLint("MissingPermission") // The app asks before the call starts.
  fun start() {
    takeSound()
    val smallestIn = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    val microphone = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(smallestIn, FRAME * 8))
    if (microphone.state != AudioRecord.STATE_INITIALIZED) {
      microphone.release()
      giveBackSound()
      throw MicrophoneException()
    }
    val echo = if (AcousticEchoCanceler.isAvailable()) AcousticEchoCanceler.create(microphone.audioSessionId)?.apply { enabled = true } else null
    val smallestOut = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
    val format = AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()
    val speaker = AudioTrack.Builder().setAudioAttributes(voice).setAudioFormat(format).setBufferSizeInBytes(maxOf(smallestOut, FRAME * 12)).build()
    running = true
    worker = thread(name = "askbycall-voice") {
      android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO)
      try { talk(microphone, speaker) } catch (_: Exception) { onInterrupted() } finally {
        echo?.release()
        microphone.release()
        speaker.release()
      }
    }
  }

  private fun talk(microphone: AudioRecord, speaker: AudioTrack) = Wav(recording).use { wav ->
    val mine = ByteArray(FRAME)
    var ai = ByteArray(0)
    var toSend = ByteArray(0)
    microphone.startRecording()
    speaker.play()
    speaker.write(ByteArray(FRAME * 5), 0, FRAME * 5) // A small head start, so the voice does not break up.
    while (running) {
      val size = microphone.read(mine, 0, FRAME)
      if (size <= 0) { if (running) onInterrupted(); break }
      if (interrupted) { interrupted = false; ai = ByteArray(0); lastLoud = 0 }
      while (ai.size < size) ai += waiting.poll() ?: break
      val now = ai.copyOf(size) // Filled up with silence.
      ai = ai.copyOfRange(minOf(size, ai.size), ai.size)
      speaker.write(now, 0, size, AudioTrack.WRITE_NON_BLOCKING)
      val aiLevel = loudness(now)
      if (aiLevel > LOUD) lastLoud = System.currentTimeMillis()
      wav.write(mix(mine, now, size))
      toSend += mine.copyOf(size)
      if (toSend.size >= FRAME * 2) {
        val speaking = aiSpeaking
        onSound(Base64.encodeToString(toSend, Base64.NO_WRAP), if (speaking) aiLevel else loudness(toSend), speaking)
        toSend = ByteArray(0)
      }
    }
    microphone.stop()
  }

  fun stop() {
    if (!running && worker == null) return
    running = false
    worker?.join(2_000)
    worker = null
    giveBackSound()
  }

  private val voice = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()

  private fun takeSound() {
    focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(voice)
      .setOnAudioFocusChangeListener { if (it == AudioManager.AUDIOFOCUS_LOSS || it == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) onInterrupted() }.build()
      .also { audio.requestAudioFocus(it) }
    audio.mode = AudioManager.MODE_IN_COMMUNICATION
    // Use the loudspeaker, unless earphones are connected.
    if (Build.VERSION.SDK_INT >= 31) {
      val devices = audio.availableCommunicationDevices
      (devices.firstOrNull { it.type in EARPHONES } ?: devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER })?.let(audio::setCommunicationDevice)
    } else {
      @Suppress("DEPRECATION")
      audio.isSpeakerphoneOn = audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).none { it.type in EARPHONES }
    }
  }

  val isSpeaker get() = if (Build.VERSION.SDK_INT >= 31) audio.communicationDevice?.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER else @Suppress("DEPRECATION") audio.isSpeakerphoneOn

  fun setSpeaker(on: Boolean): Boolean {
    if (!running) return isSpeaker
    if (Build.VERSION.SDK_INT >= 31) {
      val devices = audio.availableCommunicationDevices
      val quiet = devices.firstOrNull { it.type in EARPHONES } ?: devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
      val wanted = if (on) devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER } else quiet
      // The phone may take a moment to switch, so the answer is what it agreed to.
      return if (wanted != null && audio.setCommunicationDevice(wanted)) on else isSpeaker
    }
    @Suppress("DEPRECATION")
    audio.isSpeakerphoneOn = on
    return on
  }

  private fun giveBackSound() {
    if (Build.VERSION.SDK_INT >= 31) audio.clearCommunicationDevice()
    else @Suppress("DEPRECATION") { audio.isSpeakerphoneOn = false }
    audio.mode = AudioManager.MODE_NORMAL
    focus?.let(audio::abandonAudioFocusRequest)
    focus = null
  }

  private companion object {
    val EARPHONES = setOf(AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_BLUETOOTH_SCO, 26 /* BLE headset */)
  }
}

private fun sample(bytes: ByteArray, at: Int) = (bytes[at + 1].toInt() shl 8) or (bytes[at].toInt() and 0xff)

private fun loudness(bytes: ByteArray): Float {
  if (bytes.size < 2) return 0f
  var sum = 0.0
  for (i in 0 until bytes.size - 1 step 2) { val s = sample(bytes, i) / 32768.0; sum += s * s }
  return sqrt(sum / (bytes.size / 2)).toFloat()
}

private fun mix(a: ByteArray, b: ByteArray, size: Int): ByteArray {
  val out = ByteArray(size)
  for (i in 0 until size - 1 step 2) {
    val s = (sample(a, i) + sample(b, i)).coerceIn(-32768, 32767)
    out[i] = s.toByte()
    out[i + 1] = (s shr 8).toByte()
  }
  return out
}

private class Wav(file: File) : AutoCloseable {
  private val out: RandomAccessFile
  private var size = 0
  init {
    file.parentFile?.mkdirs()
    out = RandomAccessFile(file, "rw")
    out.setLength(0)
    out.write(header())
  }
  fun write(bytes: ByteArray) { out.write(bytes); size += bytes.size }
  override fun close() { out.seek(0); out.write(header()); out.close() }
  private fun header() = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
    .put("RIFF".toByteArray()).putInt(36 + size).put("WAVEfmt ".toByteArray()).putInt(16).putShort(1).putShort(1)
    .putInt(RATE).putInt(RATE * 2).putShort(2).putShort(16).put("data".toByteArray()).putInt(size).array()
}
