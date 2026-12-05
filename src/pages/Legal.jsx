import React from 'react'
import { Link } from 'react-router-dom'
import StudyPageHeader from '../components/StudyPageHeader.jsx'

function removeStudyData() {
  for (const storage of [localStorage, sessionStorage]) {
    const keys = Object.keys(storage).filter((key) =>
      key.startsWith('studyhub_') || key === 'enem_history' || key === 'theme')
    keys.forEach((key) => storage.removeItem(key))
  }
}

export default function Legal({ terms = false }) {
  const [confirming, setConfirming] = React.useState(false)
  const [notice, setNotice] = React.useState('')

  function clearData() {
    try {
      removeStudyData()
      setNotice('Os dados de estudo e preferências deste navegador foram apagados.')
    } catch {
      setNotice('Não foi possível apagar todos os dados. Use as configurações do navegador para limpar os dados do StudyHub.')
    }
    setConfirming(false)
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 sm:px-6">
      <StudyPageHeader description="Versão inicial para revisão antes do lançamento.">
        {terms ? 'Termos de Uso' : 'Política de Privacidade'}
      </StudyPageHeader>
      {terms ? (
        <div className="study-card space-y-5 text-sm leading-relaxed">
          <section><h2 className="font-semibold">Uso do StudyHub</h2>
            <p className="mt-2 text-muted">Use a plataforma para estudar e praticar. Respeite a privacidade de outras pessoas e os limites de uso das ferramentas.</p></section>
          <section><h2 className="font-semibold">Questões e respostas da IA</h2>
            <p className="mt-2 text-muted">O tutor e os materiais gerados podem conter erros. Confira informações relevantes com os cadernos e gabaritos oficiais do Inep.</p></section>
          <section><h2 className="font-semibold">Conta e assinatura</h2>
            <p className="mt-2 text-muted">Quando a oferta estiver disponível, consulte preço e renovação na tela de pagamento da Stripe. Em Minha conta você pode gerenciar a assinatura, cancelar a renovação e solicitar a exclusão da conta.</p></section>
          <Link to="/privacidade" className="text-accent underline">Política de Privacidade</Link>
        </div>
      ) : (
        <div className="study-card space-y-5 text-sm leading-relaxed">
          <section><h2 className="font-semibold">Dados neste navegador</h2>
            <p className="mt-2 text-muted">Tema, progresso, respostas, simulados, cartões, favoritas e revisões ficam no navegador. Quem usa o mesmo perfil do navegador pode ver esses dados. Você pode exportar uma cópia em <Link to="/progresso" className="text-accent underline">Meu progresso</Link>.</p></section>
          <section><h2 className="font-semibold">Conta e serviços externos</h2>
            <p className="mt-2 text-muted">O Supabase usa seu e-mail para enviar códigos de acesso e verifica sua senha ao entrar. A Stripe processa pagamentos e guarda os dados de cobrança. O StudyHub usa a identificação da conta e a situação da assinatura para liberar o plano. Um cookie de sessão é usado para manter você conectado.</p>
            <p className="mt-2 text-muted">Ao usar a IA, o StudyHub envia a mensagem e o contexto necessário à Groq. O YouTube recebe os assuntos pesquisados e pode usar cookies ao reproduzir vídeos incorporados. Evite escrever nomes, documentos ou outras informações pessoais em mensagens e buscas.</p></section>
          <section><h2 className="font-semibold">Limites de uso e registros</h2>
            <p className="mt-2 text-muted">Contadores temporários ajudam a proteger as funções de acesso e estudo. Eles usam o identificador da conta ou um código derivado do endereço IP. O canal de atendimento, os prazos de retenção e os detalhes dos provedores serão confirmados antes do lançamento.</p></section>
          <section><h2 className="font-semibold">Registro de acessos</h2>
            <p className="mt-2 text-muted">Quando o monitor está ativo, o StudyHub guarda o identificador da conta e o horário de cada login confirmado. A administração vê os totais e horários recentes. Os registros são apagados quando a conta é excluída.</p></section>
          <section><h2 className="font-semibold">Apagar dados</h2>
            <p className="mt-2 text-muted">Você pode apagar o progresso deste navegador aqui e solicitar a exclusão da conta em <Link to="/conta" className="text-accent underline">Minha conta</Link>. Cópias exportadas e registros de pagamento seguem o armazenamento em que foram criados.</p>
            {confirming ? (
              <div className="mt-4 space-y-3">
                <p>Confirme para apagar o progresso, os cartões e os rascunhos deste navegador.</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ghost" onClick={clearData}>Confirmar exclusão</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>Cancelar</button>
                </div>
              </div>
            ) : <button type="button" className="btn btn-ghost mt-4" onClick={() => { setNotice(''); setConfirming(true) }}>Apagar dados deste navegador</button>}
            <p className="mt-2 text-muted" role="status">{notice}</p>
          </section>
        </div>
      )}
    </main>
  )
}
