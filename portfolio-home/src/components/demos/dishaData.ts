/** Made-up but correct sample content for the Disha demo: two roadmap weeks and one lesson. */

export interface Task {
  id: string
  title: string
  /** The lesson this task opens in the demo, if any. */
  lesson?: boolean
}

export interface Week {
  n: number
  title: string
  hours: number
  tasks: Task[]
}

export const WEEKS: Week[] = [
  {
    n: 1,
    title: 'Python for frontend developers',
    hours: 12,
    tasks: [
      { id: 'w1-js', title: 'Lesson: Python for JavaScript developers' },
      { id: 'w1-lists', title: 'Lesson: Lists, dicts and comprehensions' },
      { id: 'w1-code', title: 'Coding practice: total a CSV of invoices per customer' },
      { id: 'w1-quiz', title: 'Quiz: Python basics' },
    ],
  },
  {
    n: 13,
    title: 'Embeddings and retrieval',
    hours: 13,
    tasks: [
      { id: 'w13-cosine', title: 'Lesson: Cosine similarity', lesson: true },
      { id: 'w13-chunk', title: 'Lesson: Chunking documents for search' },
      { id: 'w13-code', title: 'Coding practice: rank help articles for a customer question' },
      { id: 'w13-quiz', title: 'Quiz: Retrieval basics' },
    ],
  },
]

export const STARTING_DONE = ['w1-js', 'w1-lists']

export const LESSON_TASK = 'w13-cosine'

export const CODE = `import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    return dot / (norm_a * norm_b)

query = [0.2, 0.8, 0.1]
docs = {
    "refund policy": [0.1, 0.9, 0.0],
    "late fees": [0.3, 0.6, 0.4],
    "office hours": [0.9, 0.1, 0.3],
}
for name, vec in docs.items():
    print(name, round(cosine(query, vec), 3))`

/** What the code above prints, worked out ahead of time. */
export const OUTPUT = `refund policy 0.984
late fees 0.894
office hours 0.366`

export const SOLUTION = `def top_k(query, docs, k):
    ranked = sorted(
        docs,
        key=lambda name: cosine(query, docs[name]),
        reverse=True,
    )
    return ranked[:k]

print(top_k(query, docs, 2))
# ['refund policy', 'late fees']`

export interface Question {
  id: string
  text: string
  options: string[]
  answer: number
  why: string
}

export const QUIZ: Question[] = [
  {
    id: 'q1',
    text: 'Two vectors point in exactly the same direction. What is their cosine similarity?',
    options: ['0', '1', '-1'],
    answer: 1,
    why: 'The angle between them is 0, and cos 0 is 1.',
  },
  {
    id: 'q2',
    text: 'What is the cosine similarity of [1, 0] and [0, 1]?',
    options: ['1', '0.5', '0'],
    answer: 2,
    why: 'Their dot product is 0, so they are at right angles.',
  },
  {
    id: 'q3',
    text: 'Why does a long document not score higher just for being long?',
    options: [
      'The score divides by both vector lengths',
      'Only the first number in each vector is used',
      'Long documents are cut before scoring',
    ],
    answer: 0,
    why: 'Dividing by the lengths leaves only the angle, so size drops out.',
  },
]
