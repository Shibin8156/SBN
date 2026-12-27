import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMalayalamDomainHints,
  isCancelPhrase,
  isConfirmPhrase,
  isStopConversationPhrase,
  looksMalayalamOrManglish,
  normalizeMalayalamTranscript,
  resolveScoobyLanguage,
} from './scoobyMalayalam';

test('normalizes common Malayalam STT mishearings and numerals', () => {
  assert.equal(normalizeMalayalamTranscript('സ്കുപി വെലം കുടിച്ചു'), 'സ്കൂബി വെള്ളം കുടിച്ചു');
  assert.equal(normalizeMalayalamTranscript('കതീറ്റർ ൩൦൦ ml'), 'കത്തീറ്റർ 300 ml');
  assert.equal(normalizeMalayalamTranscript('ചായയ്ക്ക് ൪൦ രൂപ ചിലവായി'), 'ചായയ്ക്ക് 40 രൂപ ചെലവായി');
  assert.equal(normalizeMalayalamTranscript('ബിൽ അഡിച്ചു'), 'ബിൽ അടച്ചു');
});

test('detects Malayalam script and everyday Kerala Manglish', () => {
  assert.equal(looksMalayalamOrManglish('ഒരു ഗ്ലാസ് വെള്ളം കുടിച്ചു'), true);
  assert.equal(looksMalayalamOrManglish('Innu randu glass vellam kudichu'), true);
  assert.equal(looksMalayalamOrManglish('Minty chedikku ozhichu, bill adachu'), true);
  assert.equal(looksMalayalamOrManglish('I drank a glass of water'), false);
  assert.equal(resolveScoobyLanguage('bill adachu', 'auto'), 'ml');
  assert.equal(resolveScoobyLanguage('open calendar', 'auto'), 'en');
  assert.equal(resolveScoobyLanguage('open calendar', 'ml'), 'ml');
});

test('recognizes Malayalam and Manglish stop, confirm, and cancel phrases', () => {
  assert.equal(isStopConversationPhrase('നിർത്തൂ'), true);
  assert.equal(isStopConversationPhrase('മതി ഇനി.'), true);
  assert.equal(isStopConversationPhrase('nirthu'), true);
  assert.equal(isConfirmPhrase('ശരി'), true);
  assert.equal(isConfirmPhrase('അതെ'), true);
  assert.equal(isCancelPhrase('വേണ്ട'), true);
  assert.equal(isCancelPhrase('റദ്ദാക്കൂ'), true);
});

test('builds deduplicated domain vocabulary hints for mixed Malayalam-English transcription', () => {
  const hint = buildMalayalamDomainHints([
    'Baclofen (sample)',
    'Minty',
    'minty',
    'Fernanda',
    'Leo',
    '',
    null,
    'Finish the pitch-deck story',
  ]);
  assert.equal(hint, 'Baclofen, Minty, Fernanda, Leo, Finish the pitch-deck story');
});
