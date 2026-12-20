import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import blueprint from './firebase-blueprint.json' with { type: 'json' };

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules includes default-deny, email_verified gate, and all blueprint collections', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes('match /users/{userId}'));
  assert.ok(rulesText.includes('match /workspaces/{workspaceId}'));
  assert.ok(rulesText.includes('match /saved_layers/{layerId}'));
  assert.ok(rulesText.includes('match /saved_analyses/{analysisId}'));
});

test('validation synchronicity: blueprint bounds match firestore.rules guards', () => {
  const userProps = blueprint.entities.UserProfile.properties;
  assert.ok(rulesText.includes(`data.email.size() <= ${userProps.email.maxLength}`));
  assert.ok(rulesText.includes(`data.displayName.size() <= ${userProps.displayName.maxLength}`));

  const layerProps = blueprint.entities.SavedLayerDoc.properties;
  assert.ok(rulesText.includes(`data.svg.size() <= ${layerProps.svg.maxLength}`));
  assert.ok(rulesText.includes(`data.title.size() <= ${layerProps.title.maxLength}`));

  const analysisProps = blueprint.entities.SavedAnalysisDoc.properties;
  assert.ok(rulesText.includes(`data.summary.size() <= ${analysisProps.summary.maxLength}`));
});
