export function serviceHttpError(service, status, { code, retryAfter } = {}) {
  const subject = service === 'IA' ? 'A IA' : 'A busca de vídeos'
  let message
  let retryAt
  if (status === 429) {
    const label = service === 'IA' ? 'da IA' : 'da busca de vídeos'
    const now = Date.now()
    const retryTime = /^\d{1,7}$/.test(retryAfter) ? now + Number(retryAfter) * 1000 : Date.parse(retryAfter)
    let retryMessage = 'Tente novamente mais tarde.'
    if (Number.isFinite(retryTime) && retryTime > now) {
      retryAt = retryTime
      const seconds = Math.ceil((retryAt - now) / 1000)
      if (code?.endsWith('_daily_limit') || seconds >= 3600) {
        const reset = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(retryAt)
        retryMessage = `Tente novamente a partir de ${reset} (horário local).`
      } else {
        const minutes = Math.ceil(seconds / 60)
        const wait = seconds < 60 ? `${seconds} s` : `${minutes} min`
        retryMessage = `Aguarde ${wait} e tente novamente.`
      }
    }
    message = `Limite de uso ${label}${code?.endsWith('_daily_limit') ? ' diário' : ''} atingido. ${retryMessage}`
  } else if (status === 504) message = `${subject} demorou para responder. Tente novamente.`
  else if (status === 401 && service === 'IA') message = 'Não foi possível acessar o tutor de IA. Tente novamente mais tarde.'
  else if (status === 401 || status === 403) message = `${subject} está indisponível por configuração. Tente novamente mais tarde.`
  else if (status >= 500) message = `${subject} está temporariamente indisponível. Tente novamente mais tarde.`
  else message = `Não foi possível ${service === 'IA' ? 'consultar a IA' : 'buscar vídeos'}. Tente novamente.`
  return Object.assign(new Error(message), { code, status, retryAt })
}

export async function serviceResponseError(service, response) {
  const data = response.status === 429 && typeof response.json === 'function'
    ? await response.json().catch(() => null)
    : null
  return serviceHttpError(service, response.status, {
    code: typeof data?.code === 'string' ? data.code : undefined,
    retryAfter: response.headers?.get?.('Retry-After')
  })
}

export function serviceNetworkError(service) {
  return Object.assign(new Error(`Falha de conexão ao ${service === 'IA' ? 'consultar a IA' : 'buscar vídeos'}. Confira sua internet e tente novamente.`), { code: 'network_error' })
}
