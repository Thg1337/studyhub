import React from 'react'
import { useLocation } from 'react-router-dom'
import StudyIcon from './StudyIcon.jsx'

const identities = {
  explore: { icon: 'explore', label: 'Matérias e conteúdos', tone: 'blue' },
  simulados: {
    icon: 'exam',
    label: 'Provas e treinos',
    tone: 'lavender',
  },
  flashcards: {
    icon: 'cards',
    label: 'Revisão por cartões',
    tone: 'peach',
  },
  favoritas: {
    icon: 'saved',
    label: 'Sua biblioteca',
    tone: 'yellow',
  },
  progresso: {
    icon: 'progress',
    label: 'Seu ritmo de estudo',
    tone: 'mint',
  },
  caderno: { icon: 'notebook', label: 'Anotações pessoais', tone: 'mint' },
  quiz: { icon: 'questions', label: 'Questões por assunto', tone: 'lavender' },
}

export default function StudyPageHeader({
  kicker,
  children,
  description,
  actions,
}) {
  const { pathname } = useLocation()
  const identity = identities[pathname.split('/')[1]] || {
    icon: 'logo',
    label: 'StudyHub',
    tone: 'mint',
  }
  return (
    <header
      className={`study-page-header page-tone-${identity.tone} no-print`}
      data-reveal
    >
      <div className="page-heading-main">
        <span className={`page-heading-icon ${identity.tone}`}>
          <StudyIcon
            name={identity.icon}
            size={27}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </span>
        <div>
          <p className="page-kicker">
            {kicker && children ? kicker : identity.label}
          </p>
          <h1 className="display-title font-display">{children || kicker}</h1>
          {description && <p className="page-description">{description}</p>}
        </div>
      </div>
      {actions ? <div className="page-heading-actions">{actions}</div> : null}
    </header>
  )
}
