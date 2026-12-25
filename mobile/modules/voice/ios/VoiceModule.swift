import AVFoundation
import ExpoModulesCore

public class VoiceModule: Module {
  private var call: VoiceSession?

  public func definition() -> ModuleDefinition {
    Name("Voice")
    Events("onSound", "onInterrupted")

    AsyncFunction("start") { (recording: URL) in
      self.call?.stop()
      let call = VoiceSession(
        recording: recording,
        onSound: { [weak self] audio, level, ai in self?.sendEvent("onSound", ["audio": audio, "level": level, "ai": ai]) },
        onInterrupted: { [weak self] in self?.sendEvent("onInterrupted", [:]) })
      self.call = call
      do { try call.start() } catch {
        call.stop()
        self.call = nil
        throw error
      }
    }
    Function("play") { (audio: String) in
      if let data = Data(base64Encoded: audio) { self.call?.play(data) }
    }
    Function("interrupt") { self.call?.interrupt() }
    Function("isPlaying") { self.call?.isPlaying ?? false }
    Function("setSpeaker") { (on: Bool) -> Bool in
      guard self.call != nil else { return true }
      try? AVAudioSession.sharedInstance().overrideOutputAudioPort(on ? .speaker : .none)
      return AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .builtInSpeaker }
    }
    Function("isSpeaker") { AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .builtInSpeaker } }
    AsyncFunction("stop") {
      self.call?.stop()
      self.call = nil
    }
    OnDestroy {
      self.call?.stop()
      self.call = nil
    }
  }
}

final class MicrophoneException: Exception, @unchecked Sendable {
  override var reason: String { "The microphone could not start" }
}

/**
 The microphone is the clock. For every 20 ms it gives, 20 ms of the AI's voice is played,
 and both are saved together, so the recording stays in step with the call.
 */
final class VoiceSession {
  private static let rate = 16_000.0
  private static let frame = 640  // 20 ms of 16-bit sound
  private static let loud: Float = 0.01
  private static let pause = 0.7  // Shorter gaps than this are pauses inside a sentence.

  private let queue = DispatchQueue(label: "askbycall.voice", qos: .userInteractive)
  private let engine = AVAudioEngine()
  private let player = AVAudioPlayerNode()
  private let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false)!
  private let onSound: (String, Float, Bool) -> Void
  private let onInterrupted: () -> Void
  private let recording: URL
  private var file: FileHandle?
  private var size = 0
  private var heard = Data()  // microphone sound that is not handled yet
  private var waiting = Data()  // AI voice that is not played yet
  private var toSend = Data()
  private var lastLoud = Date.distantPast
  private var running = false
  private var observers: [NSObjectProtocol] = []
  private var test: TestVoice?

  init(recording: URL, onSound: @escaping (String, Float, Bool) -> Void, onInterrupted: @escaping () -> Void) {
    self.recording = recording
    self.onSound = onSound
    self.onInterrupted = onInterrupted
  }

  var isPlaying: Bool { queue.sync { Date().timeIntervalSince(lastLoud) < Self.pause || waiting.contains { $0 != 0 } } }

  func start() throws {
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
    try session.setActive(true)
    try openFile()
    test = TestVoice()
    engine.attach(player)
    try queue.sync {
      running = true
      try startEngine()
    }
    let center = NotificationCenter.default
    observers = [
      center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: nil) { [weak self] note in
        if note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue { self?.onInterrupted() }
      },
      // Earphones were connected or removed.
      center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
        self?.queue.async {
          guard let self, self.running else { return }
          do { try self.startEngine() } catch { self.onInterrupted() }
        }
      },
    ]
  }

  private func startEngine() throws {
    engine.stop()
    let useMicrophone = test == nil
    if useMicrophone {
      let input = engine.inputNode
      input.removeTap(onBus: 0)
      #if !targetEnvironment(simulator)
        if !input.isVoiceProcessingEnabled { try input.setVoiceProcessingEnabled(true) }
      #endif
      let from = input.outputFormat(forBus: 0)
      guard from.sampleRate > 0, from.channelCount > 0,
        let mono = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: from.sampleRate, channels: 1, interleaved: false),
        let converter = AVAudioConverter(from: mono, to: format)
      else { throw MicrophoneException() }
      input.installTap(onBus: 0, bufferSize: 1024, format: from) { [weak self] buffer, _ in
        guard let self, let sound = self.convert(buffer, mono: mono, converter: converter) else { return }
        self.queue.async { self.microphone(sound) }
      }
    }
    engine.connect(player, to: engine.mainMixerNode, format: format)
    engine.prepare()
    try engine.start()
    player.play()
    schedule(Data(count: Self.frame * 8))  // A small head start, so the voice does not break up.
    if !useMicrophone { tick() }
  }

  /** The first channel only, changed to 16 kHz. Echo removal can add channels that are not needed. */
  private func convert(_ buffer: AVAudioPCMBuffer, mono: AVAudioFormat, converter: AVAudioConverter) -> Data? {
    guard let from = buffer.floatChannelData?[0],
      let one = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: buffer.frameLength),
      let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(Double(buffer.frameLength) * Self.rate / mono.sampleRate) + 32)
    else { return nil }
    one.frameLength = buffer.frameLength
    let step = buffer.stride
    for i in 0..<Int(buffer.frameLength) { one.floatChannelData![0][i] = from[i * step] }
    var given = false
    var problem: NSError?
    converter.convert(to: out, error: &problem) { _, status in
      if given {
        status.pointee = .noDataNow
        return nil
      }
      given = true
      status.pointee = .haveData
      return one
    }
    if problem != nil { return nil }
    let samples = UnsafeBufferPointer(start: out.floatChannelData![0], count: Int(out.frameLength)).map { Int16(max(-1, min(1, $0)) * 32767) }
    return samples.withUnsafeBufferPointer { Data(buffer: $0) }
  }

  private func microphone(_ sound: Data) {
    guard running else { return }
    heard.append(sound)
    while heard.count >= Self.frame {
      let mine = Data(heard.prefix(Self.frame))
      heard = Data(heard.dropFirst(Self.frame))
      var ai = Data(waiting.prefix(Self.frame))
      waiting = Data(waiting.dropFirst(Self.frame))
      ai.append(Data(count: Self.frame - ai.count))
      schedule(ai)

      let aiLevel = Self.loudness(ai)
      if aiLevel > Self.loud { lastLoud = Date() }
      let aiSpeaking = Date().timeIntervalSince(lastLoud) < Self.pause
      write(Self.mix(mine, ai))
      toSend.append(mine)
      if toSend.count >= Self.frame * 2 {
        onSound(toSend.base64EncodedString(), aiSpeaking ? aiLevel : Self.loudness(toSend), aiSpeaking)
        toSend = Data()
      }
    }
  }

  private func schedule(_ sound: Data) {
    let count = sound.count / 2
    guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)) else { return }
    buffer.frameLength = AVAudioFrameCount(count)
    let samples = Self.samples(sound)
    for i in 0..<count { buffer.floatChannelData![0][i] = Float(samples[i]) / 32768 }
    player.scheduleBuffer(buffer, completionHandler: nil)
  }

  func play(_ sound: Data) { queue.async { if self.running { self.waiting.append(sound) } } }
  func interrupt() { queue.async { self.waiting = Data(); self.lastLoud = .distantPast } }

  func stop() {
    observers.forEach(NotificationCenter.default.removeObserver)
    observers = []
    let wasRunning = queue.sync { () -> Bool in
      let was = running
      running = false
      closeFile()
      return was
    }
    guard wasRunning else { return }
    if test == nil { engine.inputNode.removeTap(onBus: 0) }
    player.stop()
    engine.stop()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  // MARK: Sound

  private static func samples(_ data: Data) -> [Int16] {
    var out = [Int16](repeating: 0, count: data.count / 2)
    _ = out.withUnsafeMutableBytes { data.copyBytes(to: $0, count: data.count / 2 * 2) }
    return out
  }

  private static func loudness(_ data: Data) -> Float {
    let all = samples(data)
    if all.isEmpty { return 0 }
    return (all.reduce(Float(0)) { $0 + (Float($1) / 32768) * (Float($1) / 32768) } / Float(all.count)).squareRoot()
  }

  private static func mix(_ a: Data, _ b: Data) -> Data {
    let mixed = zip(samples(a), samples(b)).map { Int16(clamping: Int($0) + Int($1)) }
    return mixed.withUnsafeBufferPointer { Data(buffer: $0) }
  }

  // MARK: Recording

  private func openFile() throws {
    try FileManager.default.createDirectory(at: recording.deletingLastPathComponent(), withIntermediateDirectories: true)
    try header(0).write(to: recording, options: .completeFileProtectionUnlessOpen)
    // "Only on this phone" also means: not in the iCloud backup.
    var url = recording
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try url.setResourceValues(values)
    file = try FileHandle(forWritingTo: recording)
    try file?.seekToEnd()
  }

  private func write(_ sound: Data) {
    guard (try? file?.write(contentsOf: sound)) != nil else { return }
    size += sound.count
  }

  private func closeFile() {
    try? file?.seek(toOffset: 0)
    try? file?.write(contentsOf: header(size))
    try? file?.close()
    file = nil
  }

  private func header(_ size: Int) -> Data {
    var out = Data("RIFF".utf8)
    func add<T: FixedWidthInteger>(_ value: T) { withUnsafeBytes(of: value.littleEndian) { out.append(contentsOf: $0) } }
    add(UInt32(36 + size)); out.append(Data("WAVEfmt ".utf8)); add(UInt32(16)); add(UInt16(1)); add(UInt16(1))
    add(UInt32(Self.rate)); add(UInt32(Self.rate * 2)); add(UInt16(2)); add(UInt16(16)); out.append(Data("data".utf8)); add(UInt32(size))
    return out
  }

  // MARK: Tests

  /** Test builds can answer with sound clips instead of a person. */
  private func tick() {
    queue.asyncAfter(deadline: .now() + 0.02) { [weak self] in
      guard let self, self.running, let test = self.test else { return }
      let due = test.framesDue()
      for _ in 0..<due { self.microphone(test.next(quiet: Date().timeIntervalSince(self.lastLoud) >= Self.pause, size: Self.frame)) }
      self.tick()
    }
  }
}

/** Reads the wav files in Documents/test-voice and says one clip each time the AI has been quiet for a moment. Only in debug builds. */
private final class TestVoice {
  private var clips: [Data] = []
  private var clip = Data()
  private var quietFrames = -100
  private let began = Date()
  private var given = 0

  init?() {
    #if DEBUG
      let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("test-voice")
      let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
      clips = files.sorted { $0.path < $1.path }.compactMap { try? Data(contentsOf: $0) }.map { Data($0.dropFirst(44)) }
      if clips.isEmpty { return nil }
    #else
      return nil
    #endif
  }

  func framesDue() -> Int {
    let due = Int(Date().timeIntervalSince(began) / 0.02) - given
    given += due
    return due
  }

  func next(quiet: Bool, size: Int) -> Data {
    quietFrames = quiet ? quietFrames + 1 : 0
    if clip.isEmpty, quietFrames > 60, !clips.isEmpty {
      clip = clips.removeFirst()
      quietFrames = -150
    }
    var out = Data(clip.prefix(size))
    clip = Data(clip.dropFirst(size))
    out.append(Data(count: size - out.count))
    return out
  }
}
