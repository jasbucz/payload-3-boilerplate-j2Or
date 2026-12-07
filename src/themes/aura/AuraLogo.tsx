/* eslint-disable @next/next/no-img-element */
import React from 'react'

export const AuraLogo: React.FC<{ className?: string }> = ({ className }) => (
  <span className={['aura-logo', className].filter(Boolean).join(' ')}>
    <img alt="AURA" className="aura-logo__word" height={31} src="/aura/logo-aura.svg" width={196} />
  </span>
)
