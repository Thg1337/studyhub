export const SITE_URL = 'https://studyhub-sage-phi.vercel.app'
export const SHARE_IMAGE = `${SITE_URL}/previa-animacoes-studyhub.jpg`

const quizSubjects = ['Matemática', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Filosofia', 'Sociologia', 'Português', 'Geral']
const generatedPracticeSubjects = new Set(['Filosofia', 'Sociologia'])

const staticPages = {
  '/': {
    title: 'StudyHub — Estude com método para o ENEM',
    description: 'Pratique com questões oficiais do ENEM, faça simulados e revise seus erros. Use o tutor de IA quando precisar de ajuda.',
    file: 'index.html'
  },
  '/explore': {
    title: 'Explore um assunto | StudyHub',
    description: 'Estude assuntos do ENEM com explicações, resumos, fórmulas e sugestões de vídeo-aulas.',
    file: 'explore.html'
  },
  '/simulados': {
    title: 'Simulados e vestibulares | StudyHub',
    description: 'Pratique com questões do ENEM, Fuvest, Unicamp, FGV e UFRN por prova e ano, com imagens e gabaritos.',
    file: 'simulados.html'
  },
  '/caderno': {
    title: 'Caderno | StudyHub',
    description: 'Crie, organize e consulte suas anotações de estudo neste navegador.',
    file: 'caderno.html',
    noindex: true
  },
  '/flashcards': {
    title: 'Flashcards para o ENEM | StudyHub',
    description: 'Crie flashcards para revisar o conteúdo do ENEM no seu ritmo com repetição espaçada.',
    file: 'flashcards.html'
  },
  '/favoritas': {
    title: 'Questões favoritas | StudyHub',
    description: 'Abra as questões que você marcou para estudar novamente neste navegador.',
    file: 'favoritas.html',
    noindex: true
  },
  '/progresso': {
    title: 'Painel de estudos | StudyHub',
    description: 'Acompanhe suas metas, revisões e desempenho nas questões do ENEM.',
    file: 'progresso.html',
    noindex: true
  },
  '/conta': {
    title: 'Minha conta | StudyHub',
    description: 'Acesse sua conta gratuita e gerencie suas preferências no StudyHub.',
    file: 'conta.html',
    noindex: true
  },
  '/privacidade': {
    title: 'Política de Privacidade | StudyHub',
    description: 'Entenda como o StudyHub usa seus dados e como apagá-los.',
    file: 'privacidade.html'
  },
  '/termos': {
    title: 'Termos de Uso | StudyHub',
    description: 'Leia os termos de uso da plataforma StudyHub.',
    file: 'termos.html'
  }
}

const practicePages = Object.fromEntries(quizSubjects.map((subject) => {
  const slug = subject.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  return [`/quiz/${subject}`, {
    title: subject === 'Geral' ? 'Prática de questões | StudyHub' : `Prática de ${subject} para o ENEM | StudyHub`,
    description: subject === 'Geral'
      ? 'Escolha o assunto, pratique questões oficiais ou gere questões extras com IA.'
      : generatedPracticeSubjects.has(subject)
        ? `Gere questões de ${subject} para o ENEM e revise seus erros no StudyHub.`
        : `Pratique ${subject} com questões oficiais do ENEM, resoluções e revisão dos seus erros.`,
    file: `quiz/${slug}.html`,
    noindex: subject === 'Geral'
  }]
}))

export const publicPages = Object.fromEntries(Object.entries({ ...staticPages, ...practicePages }).map(([path, data]) => [
  path,
  { ...data, url: `${SITE_URL}${encodeURI(path)}` }
]))

export const notFoundPage = {
  title: 'Página não encontrada | StudyHub',
  description: 'Esta página do StudyHub não está disponível.',
  file: '404.html',
  noindex: true
}

export function getPageMetadata(pathname) {
  let path
  try {
    path = decodeURI(pathname).replace(/\/+$/, '') || '/'
  } catch {
    return notFoundPage
  }
  const matchedPath = Object.keys(publicPages).find((candidate) => candidate.toLowerCase() === path.toLowerCase())
  if (matchedPath) return publicPages[matchedPath]
  return notFoundPage
}

export function pageMetaElements(page) {
  return [
    ['meta', { name: 'description', content: page.description }],
    ['meta', { name: 'robots', content: page.noindex ? 'noindex' : 'index, follow' }],
    ['meta', { property: 'og:site_name', content: 'StudyHub' }],
    ['meta', { property: 'og:locale', content: 'pt_BR' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: page.title }],
    ['meta', { property: 'og:description', content: page.description }],
    ['meta', { property: 'og:image', content: SHARE_IMAGE }],
    ['meta', { property: 'og:image:alt', content: 'Página inicial do StudyHub com um exemplo de questão comentada' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ...(page.url ? [['meta', { property: 'og:url', content: page.url }], ['link', { rel: 'canonical', href: page.url }]] : [])
  ]
}
