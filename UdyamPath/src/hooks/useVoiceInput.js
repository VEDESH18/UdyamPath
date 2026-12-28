import { useEffect, useRef, useState } from 'react';
import { apiPost } from '../services/llm';

const MAX_SECONDS = 29; // the transcription service accepts up to 30
const PAUSE_MS = 1800; // silence after speech that ends the recording
const WAIT_MS = 8000; // how long to wait for the first words

// Converts the browser's recording to 16 kHz mono WAV (base64) and reports its loudest sample
async function toWavBase64(blob) {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  context.close();
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));

  const bytes = new Uint8Array(view.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { audio: btoa(binary), peak: samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0) };
}

// Calls onSilence once the speaker pauses
function watchSilence(stream, onSilence) {
  const context = new AudioContext();
  context.resume();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const started = Date.now();
  let lastSound = 0;

  const timer = setInterval(() => {
    // A suspended meter reads as silence, so leave stopping to the user then
    if (context.state !== 'running') return;
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
    if (level > 0.01) lastSound = Date.now();
    const paused = lastSound && Date.now() - lastSound > PAUSE_MS;
    const neverSpoke = !lastSound && Date.now() - started > WAIT_MS;
    if (paused || neverSpoke) onSilence();
  }, 100);

  return () => { clearInterval(timer); context.close(); };
}

export default function useVoiceInput(languageCode, onText) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState('');
  const recorderRef = useRef(null);
  const timerRef = useRef(null);

  const stop = () => {
    clearTimeout(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  useEffect(() => stop, []);

  const start = async () => {
    setError('');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      console.warn('Microphone unavailable:', err);
      setError(err.name === 'NotAllowedError'
        ? 'Microphone access is blocked. Allow it from the icon in the address bar.'
        : 'No working microphone found.');
      return;
    }

    const chunks = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    const stopWatching = watchSilence(stream, stop);
    const micName = stream.getAudioTracks()[0]?.label || 'your microphone';
    recorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      stopWatching();
      setIsListening(false);
      setIsTranscribing(true);
      try {
        const { audio, peak } = await toWavBase64(new Blob(chunks, { type: recorder.mimeType }));
        if (peak < 0.005) {
          setError(`No sound was recorded from "${micName}". Check that it is not muted, or choose another microphone.`);
          return;
        }
        const res = await apiPost('stt', { audio, languageCode });
        const { text } = await res.json();
        if (text) onText(text);
        else setError("I couldn't hear anything. Please try again.");
      } catch (err) {
        console.error('Voice input failed:', err);
        setError('Voice input failed. Please try again or type.');
      } finally {
        setIsTranscribing(false);
      }
    };

    recorderRef.current = recorder;
    recorder.start();
    setIsListening(true);
    timerRef.current = setTimeout(stop, MAX_SECONDS * 1000);
  };

  return { isListening, isTranscribing, error, toggle: () => (isListening ? stop() : start()) };
}
