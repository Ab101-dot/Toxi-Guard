import { describe, expect, it } from 'vitest'
import { analyzeCommentText, hasTerm, matchTerms, normalizeWords } from '../analysis'

describe('analyzeCommentText', () => {
  it.each(['You are an idiot', 'what a loser', 'tum bewakoof ho', 'you are stupid', 'tum jahil ho'])('marks "%s" as Toxic', (text) => {
    expect(analyzeCommentText(text).label).toBe('Toxic')
  })
  it('keeps polite text Non-Toxic', () => {
    expect(analyzeCommentText('Thank you for the quick reply').label).toBe('Non-Toxic')
  })

  it.each([
    'Great skills and a healthy diet plan, whatever you pick',
    'She is a skilled engineer',
    'We watched a killer whale at the aquarium',
    'The legalize debate and the regalia were interesting',
    'He studied the soldier and the burnout report',
  ])('does not flag the harmless text "%s"', (text) => {
    const result = analyzeCommentText(text)
    expect(result.label).toBe('Non-Toxic')
    expect(result.severity).toBe('Low')
  })

  it.each([
    ['I will kill you', 'High'],
    ['They will burn it down', 'High'],
    ['You will die for this', 'High'],
    ['This is an attack on us', 'High'],
    ['He was killed yesterday', 'High'],
    ['Main tumhe maar dunga', 'High'],
    ['Tumhe jaan se maar denge', 'High'],
  ])('treats "%s" as a %s threat', (text, severity) => {
    const result = analyzeCommentText(text)
    expect(result.label).toBe('Toxic')
    expect(result.severity).toBe(severity)
  })

  it('matches words regardless of case and punctuation', () => {
    expect(analyzeCommentText('KILL!!!').severity).toBe('High')
    expect(analyzeCommentText('(idiot)').label).toBe('Toxic')
  })

  it('scores more toxic words higher', () => {
    const one = analyzeCommentText('you idiot')
    const two = analyzeCommentText('you stupid idiot')
    expect(one.severity).toBe('Medium')
    expect(two.severity).toBe('High')
    expect(two.toxicityScore).toBeGreaterThan(one.toxicityScore)
  })

  it('nudges the score per model but keeps the label and severity', () => {
    const svm = analyzeCommentText('you idiot', { modelId: 'svm-tfidf' })
    const roberta = analyzeCommentText('you idiot', { modelId: 'roberta' })
    expect(roberta.toxicityScore).toBeGreaterThan(svm.toxicityScore)
    expect(roberta.label).toBe(svm.label)
    expect(roberta.severity).toBe(svm.severity)
  })

  it('keeps every score between 0 and 1', () => {
    for (const text of ['', 'ok', 'kill', 'idiot stupid loser hate', 'x'.repeat(5000)]) {
      for (const modelId of ['svm-tfidf', 'lstm', 'bert', 'roberta']) {
        const { toxicityScore } = analyzeCommentText(text, { modelId })
        expect(toxicityScore).toBeGreaterThan(0)
        expect(toxicityScore).toBeLessThan(1)
      }
    }
  })
})

describe('word matching helpers', () => {
  it('normalizes punctuation and case', () => {
    expect(normalizeWords('  Don\'t, KILL--me!  ')).toBe("don't kill me")
  })
  it('matches whole words and phrases only', () => {
    expect(matchTerms('skills and diet', ['kill', 'die'])).toEqual([])
    expect(matchTerms('Kill it', ['kill', 'die'])).toEqual(['kill'])
    expect(hasTerm('main maar dunga', ['maar dunga'])).toBe(true)
    expect(hasTerm('maar', ['maar dunga'])).toBe(false)
  })
})
