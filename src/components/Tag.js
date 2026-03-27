import React from 'react';

/**
 * Tag / Badge component
 * variant: bull | bear | neutral | accent | info | purple | orange | high | medium | low
 */
export default function Tag({ children, variant = 'neutral', style }) {
  return (
    <span className={`tag tag-${variant}`} style={style}>
      {children}
    </span>
  );
}

// Convenience wrappers
export function BiasTag({ bias }) {
  if (bias === 'LONG')    return <Tag variant="bull">LONG ▲</Tag>;
  if (bias === 'SHORT')   return <Tag variant="bear">SHORT ▼</Tag>;
  return <Tag variant="neutral">NEUTRAL</Tag>;
}

export function ConfidenceTag({ confidence }) {
  if (confidence === 'HIGH')   return <Tag variant="high">HIGH</Tag>;
  if (confidence === 'MEDIUM') return <Tag variant="medium">MED</Tag>;
  if (confidence === 'MANUAL') return <Tag variant="info">MANUAL</Tag>;
  return <Tag variant="low">LOW</Tag>;
}

export function ResultTag({ result }) {
  if (result === 'WIN')  return <Tag variant="bull">WIN</Tag>;
  if (result === 'LOSS') return <Tag variant="bear">LOSS</Tag>;
  return <Tag variant="neutral">BE</Tag>;
}
