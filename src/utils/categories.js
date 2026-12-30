export const CATEGORY_LABELS = [
  { key: 'toxic', label: 'Toxic' },
  { key: 'severe_toxic', label: 'Severe toxic' },
  { key: 'obscene', label: 'Obscene' },
  { key: 'threat', label: 'Threat' },
  { key: 'insult', label: 'Insult' },
  { key: 'identity_hate', label: 'Identity hate' },
]

export function suggestedAction(prediction) {
  if (prediction.severity === 'High') return 'Remove the content and escalate to the security team.'
  if (prediction.severity === 'Medium') return 'Hide the content until a moderator reviews it.'
  if (prediction.label === 'Toxic') return 'Warn the user and keep monitoring.'
  return 'No action needed.'
}
