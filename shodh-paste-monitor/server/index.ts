import { createApp } from './app.ts'

const { app } = createApp()

const PORT = Number(process.env.PORT) || 3000
app.listen(PORT, '0.0.0.0', () => {
  console.log(`shodh-paste-monitor listening on http://localhost:${PORT}`)
})
