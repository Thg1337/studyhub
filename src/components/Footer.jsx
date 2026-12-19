import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="workspace-footer">
      <div className="footer-identity">
        <img src="/studyhub-mark.svg" width="26" height="26" alt="" />
        <span>StudyHub</span>
        <p>Estudo gratuito, no seu ritmo.</p>
      </div>
      <nav aria-label="Documentos do StudyHub">
        <Link to="/conta">
          Minha conta <ArrowUpRight size={12} aria-hidden="true" />
        </Link>
        <Link to="/privacidade">Privacidade</Link>
        <Link to="/termos">Termos</Link>
      </nav>
      <p className="footer-local">
        © {new Date().getFullYear()} StudyHub · Estudos salvos neste navegador.
      </p>
    </footer>
  )
}
