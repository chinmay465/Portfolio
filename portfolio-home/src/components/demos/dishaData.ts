/** Made-up but correct sample content for the Disha demo: today's numbers and one short lesson. */

export type NodeId = 'user' | 'model' | 'code' | 'api'

export interface FlowNode {
  id: NodeId
  label: string
  sub: string
}

/** The boxes of the lesson's diagram, left to right. */
export const NODES: FlowNode[] = [
  { id: 'user', label: 'Customer', sub: 'asks' },
  { id: 'model', label: 'Model', sub: 'decides' },
  { id: 'code', label: 'Your code', sub: 'runs tools' },
  { id: 'api', label: 'Orders API', sub: 'has the data' },
]

/** One spoken line: the caption, which boxes light up and what travels between them. */
export interface Beat {
  text: string
  focus: NodeId[]
  packet?: { from: NodeId; to: NodeId; label: string }
}

export interface FlowScene {
  kind: 'flow'
  title: string
  beats: Beat[]
}

export interface CheckScene {
  kind: 'check'
  title: string
  prompt: string
  options: string[]
  answer: number
  why: string
}

export interface CodeScene {
  kind: 'code'
  title: string
  prompt: string
  code: string
  options: string[]
  answer: number
  /** What the code prints, worked out ahead of time. */
  output: string
  why: string
}

export type Scene = FlowScene | CheckScene | CodeScene

export const LESSON = {
  module: 'LLM apps and agents',
  week: 11,
  title: 'How an agent uses a tool',
  minutes: 2,
}

export const SCENES: Scene[] = [
  {
    kind: 'flow',
    title: 'A question it cannot answer',
    beats: [
      {
        text: 'A customer asks where order 1042 is.',
        focus: ['user', 'model'],
        packet: { from: 'user', to: 'model', label: 'Where is 1042?' },
      },
      { text: 'The model cannot see your orders database.', focus: ['model'] },
      {
        text: 'So it asks for a tool instead of guessing.',
        focus: ['model', 'code'],
        packet: { from: 'model', to: 'code', label: 'get_order(1042)' },
      },
    ],
  },
  {
    kind: 'flow',
    title: 'Your code runs the tool',
    beats: [
      {
        text: 'Your code calls the real orders API.',
        focus: ['code', 'api'],
        packet: { from: 'code', to: 'api', label: 'GET /orders/1042' },
      },
      {
        text: 'The API sends back the order status.',
        focus: ['api', 'code'],
        packet: { from: 'api', to: 'code', label: 'shipped' },
      },
      {
        text: 'Your code hands that result to the model.',
        focus: ['code', 'model'],
        packet: { from: 'code', to: 'model', label: 'tool result' },
      },
    ],
  },
  {
    kind: 'check',
    title: 'Who runs it?',
    prompt: 'Who actually runs get_order?',
    options: ['The model', 'Your code', 'The customer'],
    answer: 1,
    why: 'The model only asks. Your code decides to run the tool and sends the result back.',
  },
  {
    kind: 'flow',
    title: 'The model answers',
    beats: [
      { text: 'Now the model has a fact, not a guess.', focus: ['model'] },
      {
        text: 'It writes the reply for the customer.',
        focus: ['model', 'user'],
        packet: { from: 'model', to: 'user', label: 'Shipped today' },
      },
      { text: 'Ask, run, return, answer. That is one turn of the loop.', focus: ['user', 'model', 'code', 'api'] },
    ],
  },
  {
    kind: 'code',
    title: 'Read the stop reason',
    prompt: 'What does it print?',
    code: `reply = {"stop_reason": "tool_use",
         "tool": "get_order",
         "input": {"id": 1042}}

if reply["stop_reason"] == "tool_use":
    print("run", reply["tool"], reply["input"]["id"])`,
    options: ['tool_use', 'run get_order 1042', "{'id': 1042}"],
    answer: 1,
    output: 'run get_order 1042',
    why: 'The reply asks for a tool, so the if runs and prints the tool name and the order id.',
  },
]

/** The written notes, one tab away from the video. */
export const NOTES: string[] = [
  'A model only sees the text you send it. It cannot open your database or call your APIs on its own.',
  'Tool use fixes that. You describe each tool, such as get_order, with a name and its inputs. When the model needs one, it stops and replies with a tool request instead of an answer.',
  'Your code runs the tool, checks the result and sends it back. The model then writes the answer from real data. Ask, run, return, answer is one turn of the agent loop.',
]

/** XP rules, as in the course. */
export const XP = { scene: 2, firstTry: 5, finish: 10 }

/** Where today starts in the demo. */
export const TODAY = {
  streak: 4,
  goal: 30,
  totalXp: 275,
  lessonsDone: 41,
  lessons: 96,
  perLevel: 100,
}

/** How long each spoken word stays highlighted, and the pause after a line, at 1x. */
export const WORD_MS = 340
export const HOLD_MS = 700

export const words = (text: string) => text.split(' ')
