import webpush from 'web-push'

const kinds = { refill: 'A family refill is due soon.', visit: 'A family checkup is due tomorrow.', test: 'Daily Dose test alert.' }

function send(env, subscription, kind) {
  return webpush.sendNotification(subscription, JSON.stringify({ body: kinds[kind] }), {
    TTL: 3600,
    timeout: 5000,
    vapidDetails: { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
  })
}

function validSubscription(subscription) {
  try {
    const endpoint = new URL(subscription.endpoint)
    return endpoint.protocol === 'https:' && !endpoint.port && !endpoint.username && !endpoint.password
      && (endpoint.hostname === 'fcm.googleapis.com' || endpoint.hostname.endsWith('.push.apple.com'))
      && /^[\w-]{80,100}$/.test(subscription.keys.p256dh)
      && /^[\w-]{20,30}$/.test(subscription.keys.auth)
  } catch {
    return false
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin')
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Vary': 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { headers })
    const path = new URL(request.url).pathname
    if (path === '/key' && request.method === 'GET') {
      return Response.json({ key: env.VAPID_PUBLIC_KEY }, { headers })
    }
    if (path !== '/schedule' || request.method !== 'POST') return new Response(null, { status: 404, headers })
    const pilot = env.ENROLLMENT_KEY && request.headers.get('Authorization') === 'Bearer ' + env.ENROLLMENT_KEY
    const publicBeta = env.PUBLIC_BETA === 'true' && env.BETA_RATE_LIMIT
    if (!pilot && !publicBeta) {
      return new Response(null, { status: 401, headers })
    }
    if (!pilot) {
      const ip = request.headers.get('CF-Connecting-IP')
      if (!ip || !(await env.BETA_RATE_LIMIT.limit({ key: ip })).success) {
        return new Response(null, { status: 429, headers })
      }
    }
    let input
    try {
      const body = await request.text()
      if (body.length > 24000) return new Response(null, { status: 413, headers })
      input = JSON.parse(body)
    } catch {
      return new Response(null, { status: 400, headers })
    }
    if (!input || !/^[0-9a-f-]{36}$/i.test(input.device) || !validSubscription(input.subscription)
      || !Array.isArray(input.jobs) || input.jobs.length > 100
      || input.jobs.some((job) => !job || typeof job.id !== 'string' || job.id.length > 80
        || !Number.isSafeInteger(job.due) || !['visit', 'refill'].includes(job.kind))) {
      return new Response(null, { status: 400, headers })
    }
    // With an existing device, require the same high-entropy endpoint to refresh its jobs.
    const previous = await env.DB.prepare('SELECT subscription FROM alerts WHERE device = ? LIMIT 1').bind(input.device).first()
    if (previous && JSON.parse(previous.subscription).endpoint !== input.subscription.endpoint) {
      return new Response(null, { status: 403, headers })
    }
    if (input.test) {
      if (!pilot) return new Response(null, { status: 403, headers })
      try { await send(env, input.subscription, 'test') }
      catch { return new Response(null, { status: 502, headers }) }
    } else {
      const now = Date.now()
      const jobs = [...new Map(input.jobs.map((job) => [job.id, job])).values()]
      const minimumDue = pilot ? now : now + 30000
      await env.DB.batch([
        env.DB.prepare('DELETE FROM alerts WHERE device = ? AND due > 0').bind(input.device),
        ...jobs.filter((job) => job.due >= minimumDue && job.due < now + 366 * 86400000).map((job) =>
          env.DB.prepare('INSERT OR IGNORE INTO alerts (device, id, due, subscription, kind) VALUES (?, ?, ?, ?, ?)')
            .bind(input.device, job.id, job.due, JSON.stringify(input.subscription), job.kind)),
      ])
    }
    return new Response(null, { status: 204, headers })
  },

  async scheduled(_event, env) {
    const now = Date.now()
    const { results } = await env.DB.prepare('SELECT * FROM alerts WHERE due > 0 AND due <= ? ORDER BY due LIMIT 10').bind(now).all()
    for (const row of results) {
      try {
        if (row.due >= now - 86400000) await send(env, JSON.parse(row.subscription), row.kind)
      } catch (error) {
        if (![404, 410].includes(error.statusCode)) {
          await env.DB.prepare('UPDATE alerts SET due = ? WHERE device = ? AND id = ? AND due = ?')
            .bind(now + 30 * 60000, row.device, row.id, row.due).run()
          continue
        }
      }
      await env.DB.prepare('UPDATE alerts SET due = 0 WHERE device = ? AND id = ? AND due = ?')
        .bind(row.device, row.id, row.due).run()
    }
  },
}


