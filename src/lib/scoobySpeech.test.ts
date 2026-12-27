import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRecognitionTurn, prepareScoobyVoice, recognitionLocale, speakScoobyText,
  stopSpeaking, type BrowserSpeechRecognition, type VoiceReply,
} from './scoobySpeech';

// Keep the phone APIs scoped to each test, including delayed browser callbacks.
function phone(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const starts: BrowserSpeechRecognition[] = [];
  const calls: string[] = [];
  const voices: Partial<SpeechSynthesisVoice>[] = [];
  const spoken: Utterance[] = [];
  class Utterance {
    lang = '';
    volume = 1;
    onstart?: () => void;
    onend?: () => void;
    onerror?: (event: { error: string }) => void;
    constructor(public text: string) {}
  }
  const browser = {
    isSecureContext: true,
    setTimeout, clearTimeout,
    webkitSpeechRecognition: class implements BrowserSpeechRecognition {
      lang = '';
      continuous = true;
      interimResults = false;
      maxAlternatives = 0;
      onstart = null;
      onend = null;
      onerror = null;
      onresult = null;
      start() { starts.push(this); }
      stop() { calls.push('stop'); }
      abort() { calls.push('abort'); }
    },
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: {
      getVoices: () => voices,
      speak: (utterance: Utterance) => spoken.push(utterance),
      cancel: () => calls.push('cancel'),
    },
  };
  Object.defineProperty(globalThis, 'window', { value: browser, configurable: true });
  t.after(() => {
    stopSpeaking();
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  function listen(locale = 'en-IN') {
    const turn = createRecognitionTurn(locale, {
      onListening: () => calls.push('listening'),
      onInterim: text => calls.push('heard ' + text),
      onResult: text => calls.push('command ' + text),
      onFailure: (reason, draft) => calls.push(['failure', reason, draft].join(' ').trim()),
    });
    turn.start();
    return turn;
  }
  function say(reply: VoiceReply) {
    speakScoobyText(reply, {
      onFallback: () => calls.push('fallback'),
      onEnd: () => calls.push('done'),
      onError: reason => calls.push('error ' + reason),
    });
  }
  return { browser, starts, calls, voices, spoken, listen, say };
}

function result(transcript: string, isFinal = true) {
  return { isFinal, 0: { transcript, confidence: 1 } };
}

test('the mobile recognizer honors Malayalam, including a Malayalam device locale', t => {
  const { starts, listen } = phone(t);
  const turn = listen(recognitionLocale('ml', 'en-US'));
  assert.equal(starts[0].lang, 'ml-IN');
  assert.equal(starts[0].continuous, false);
  assert.equal(starts[0].interimResults, true);
  assert.equal(recognitionLocale('auto', 'ml_IN'), 'ml-IN');
  assert.equal(recognitionLocale('en', 'ml-IN'), 'en-IN');
  assert.equal(recognitionLocale('auto', 'en-GB'), 'en-GB');
  turn.abort();
});

test('delayed mic release and repeated final events yield exactly one command', t => {
  const { starts, listen, calls } = phone(t);
  listen('ml-IN');
  const rec = starts[0];
  rec.onstart!();
  const receive = rec.onresult!;
  const end = rec.onend!;
  const final = { resultIndex: 1, results: [result('കലണ്ടർ'), result('തുറക്കുക')] };
  receive(final);
  receive(final);
  t.mock.timers.tick(400);
  assert.deepEqual(calls, ['listening', 'heard കലണ്ടർ തുറക്കുക', 'stop']);
  end();
  end();
  receive(final);
  t.mock.timers.tick(30000);
  assert.deepEqual(calls, ['listening', 'heard കലണ്ടർ തുറക്കുക', 'stop', 'command കലണ്ടർ തുറക്കുക']);
});

test('a missing end event releases the mic before delivering the final command', t => {
  const { starts, listen, calls } = phone(t);
  listen();
  starts[0].onresult!({ resultIndex: 0, results: [result('my day')] });
  t.mock.timers.tick(1000);
  assert.deepEqual(calls, ['heard my day', 'stop', 'abort', 'command my day']);
});

test('aborting a pending final invalidates timers and all stale recognition callbacks', t => {
  const { starts, listen, calls } = phone(t);
  const turn = listen();
  const { onstart, onresult, onerror, onend } = starts[0];
  onresult!({ resultIndex: 0, results: [result('log water')] });
  turn.abort();
  onstart!();
  onresult!({ resultIndex: 0, results: [result('log more water')] });
  onerror!({ error: 'aborted' });
  onend!();
  t.mock.timers.tick(30000);
  assert.deepEqual(calls, ['heard log water', 'stop', 'abort']);
});

test('an incomplete dictation stays a draft even if the first words were final', t => {
  const { starts, listen, calls } = phone(t);
  listen();
  starts[0].onresult!({ resultIndex: 0, results: [result('spent'), result('fifty', false)] });
  starts[0].onend!();
  assert.deepEqual(calls, ['heard spent fifty', 'failure no-speech spent fifty']);
});

for (const error of ['not-allowed', 'service-not-allowed', 'network']) {
  test('recognition reports ' + error + ' once and releases the microphone', t => {
    const { starts, listen, calls } = phone(t);
    listen();
    const end = starts[0].onend!;
    starts[0].onerror!({ error });
    end();
    t.mock.timers.tick(30000);
    assert.deepEqual(calls, ['abort', 'failure ' + error]);
  });
}

test('a stalled mic start fails, and an insecure page never requests the mic', t => {
  const { browser, starts, listen, calls } = phone(t);
  listen();
  t.mock.timers.tick(16000);
  browser.isSecureContext = false;
  listen();
  assert.equal(starts.length, 1);
  assert.deepEqual(calls, ['abort', 'failure start-timeout', 'failure insecure']);
});

const bilingual: VoiceReply = { lang: 'ml', text: 'നമസ്കാരം', english: 'Hello' };

test('without a Malayalam voice an English translation is spoken aloud', t => {
  const { voices, spoken, say, calls } = phone(t);
  voices.push({ lang: 'en_IN', localService: true });
  say(bilingual);
  assert.equal(spoken[0].text, 'Hello');
  assert.equal(spoken[0].lang, 'en-IN');
  spoken[0].onend!();
  assert.deepEqual(calls, ['fallback', 'done']);
});

test('while voices load, try Malayalam first and recover if the OS rejects it', t => {
  const { spoken, say, calls } = phone(t);
  say(bilingual);
  assert.equal(spoken[0].lang, 'ml-IN');
  assert.equal(spoken[0].text, bilingual.text);
  spoken[0].onerror!({ error: 'language-unavailable' });
  assert.equal(spoken[1].text, 'Hello');
  spoken[1].onend!();
  assert.deepEqual(calls, ['cancel', 'fallback', 'done']);
});

test('cancelled speech and delayed warmup callbacks cannot finish a newer turn', t => {
  const { spoken, say, calls } = phone(t);
  prepareScoobyVoice();
  assert.equal(spoken[0].volume, 0);
  const warmupEnd = spoken[0].onend!;
  say({ lang: 'en', text: 'First' });
  const { onstart, onend, onerror } = spoken[1];
  stopSpeaking();
  say({ lang: 'en', text: 'Second' });
  warmupEnd();
  onstart!();
  onerror!({ error: 'interrupted' });
  onend!();
  assert.deepEqual(calls, ['cancel', 'cancel']);
  spoken[2].onend!();
  t.mock.timers.tick(60000);
  assert.deepEqual(calls, ['cancel', 'cancel', 'done']);
});

test('a silent speech start times out instead of reporting successful playback', t => {
  const { say, calls } = phone(t);
  say({ lang: 'en', text: 'Testing' });
  t.mock.timers.tick(5000);
  assert.deepEqual(calls, ['cancel', 'error timeout']);
});

test('blocked playback does not retry outside a user gesture or report success', t => {
  const { voices, spoken, say, calls } = phone(t);
  voices.push({ lang: 'ml-IN', localService: true });
  say(bilingual);
  spoken[0].onerror!({ error: 'not-allowed' });
  t.mock.timers.tick(60000);
  assert.equal(spoken.length, 1);
  assert.deepEqual(calls, ['cancel', 'error not-allowed']);
});

test('playback that starts but never ends stops safely without repeating itself', t => {
  const { spoken, say, calls } = phone(t);
  say(bilingual);
  spoken[0].onstart!();
  const delayedEnd = spoken[0].onend!;
  t.mock.timers.tick(60000);
  delayedEnd();
  assert.equal(spoken.length, 1);
  assert.deepEqual(calls, ['cancel', 'error timeout']);
});

test('a long briefing speaks in order and finishes only after the final chunk', t => {
  const { spoken, say, calls } = phone(t);
  const text = 'Your next event is at nine. '.repeat(16).trim();
  say({ lang: 'en', text });
  assert.equal(spoken.length, 1);
  for (const utterance of spoken) {
    assert.equal(calls.length, 0);
    assert.ok(utterance.text.length <= 155);
    utterance.onstart!();
    t.mock.timers.tick(5000);
    utterance.onend!();
  }
  assert.ok(spoken.length > 1);
  assert.equal(spoken.map(u => u.text).join(' '), text);
  assert.deepEqual(calls, ['done']);
});
