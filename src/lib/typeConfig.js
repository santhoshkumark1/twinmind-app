export const TYPE_CONFIG = {
  question_to_ask: {
    label: 'Ask',
    color: 'var(--blue)',
    bg: 'rgba(97,175,239,0.08)',
    border: 'rgba(97,175,239,0.2)',
  },
  talking_point: {
    label: 'Point',
    color: 'var(--accent)',
    bg: 'rgba(99,210,190,0.08)',
    border: 'rgba(99,210,190,0.2)',
  },
  fact_check: {
    label: 'Fact',
    color: 'var(--yellow)',
    bg: 'rgba(229,192,123,0.08)',
    border: 'rgba(229,192,123,0.2)',
  },
  answer: {
    label: 'Answer',
    color: 'var(--accent)',
    bg: 'rgba(99,210,190,0.08)',
    border: 'rgba(99,210,190,0.2)',
  },
  clarification: {
    label: 'Clarify',
    color: 'var(--purple)',
    bg: 'rgba(198,120,221,0.08)',
    border: 'rgba(198,120,221,0.2)',
  },
  action_item: {
    label: 'Action',
    color: 'var(--red)',
    bg: 'rgba(224,108,117,0.08)',
    border: 'rgba(224,108,117,0.2)',
  },
}

export function getTypeConfig(type) {
  return TYPE_CONFIG[type] || TYPE_CONFIG['talking_point']
}
