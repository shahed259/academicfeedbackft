#!/usr/bin/env node
/**
 * Generates ADMIN_PASSWORD_HASH for the admin login (scrypt).
 *   npm run hash-password               (prompts, input hidden)
 *   npm run hash-password -- "secret"   (non-interactive)
 */
import { randomBytes, scrypt } from 'node:crypto'
import { createInterface } from 'node:readline'

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : '')
    rl.question(question, (answer) => {
      rl.close()
      process.stdout.write('\n')
      resolve(answer)
    })
  })
}

const password = process.argv[2] ?? (await ask('Admin password: '))
if (!password || password.length < 10) {
  console.error('Use a password with at least 10 characters.')
  process.exit(1)
}
const N = 16384
const r = 8
const p = 1
const salt = randomBytes(16)
scrypt(password, salt, 64, { N, r, p, maxmem: 256 * 1024 * 1024 }, (err, hash) => {
  if (err) throw err
  console.log(`\nADMIN_PASSWORD_HASH=scrypt:${N}:${r}:${p}:${salt.toString('base64url')}:${hash.toString('base64url')}\n`)
  console.log('Add this value to your Netlify environment variables (and .env for local dev).')
})
