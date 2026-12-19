import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import StudyIcon from './StudyIcon.jsx'

import { subjects } from '../lib/subjects.js'

export default function SubjectCards() {
  return (
    <section id="materias" className="home-subjects">
      <div className="home-heading">
        <div>
          <h2>Matérias</h2>
        </div>
        <Link to="/explore" className="home-explore">
          Explorar assuntos <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="home-grid">
        {subjects.map(({ name, desc, area, icon, tone, generated }) => (
          <Link
            key={name}
            data-generated={generated || undefined}
            to={`/quiz/${encodeURIComponent(name)}?estudo=${generated ? 'gerar' : 'treino'}${generated ? `&topic=${encodeURIComponent(name)}` : ''}`}
            aria-label={`${generated ? 'Criar treino de' : 'Praticar'} ${name}`}
            className={`home-subject ${tone}`}
          >
            <span className="home-icon">
              <StudyIcon
                name={icon}
                size={23}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </span>
            <div>
              <span className="home-area">{area}</span>
              <h3>{name}</h3>
              <p>{desc}</p>
            </div>
            <span className="home-start">
              <span>{generated ? 'Criar com IA' : 'Praticar'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
