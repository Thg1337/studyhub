import React from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'

const remarkPlugins = [remarkGfm, remarkMath]
const rehypePlugins = [[rehypeKatex, { throwOnError: false }]]

export default function QuestionMarkdown({ text, components }) {
  const formatted = text
    .replace(/(^|[^\\])R\$(?=\s*[\d$])/g, '$1R\\$')
    .replace(/\\\(([^\n]+?)\\\)/g, (_match, formula) => '$' + formula + '$')
    .replace(/(?:^|\n)\s*\\\[([\s\S]+?)\\\]\s*(?=\n|$)/g, (_match, formula) => '\n\n$$\n' + formula.trim() + '\n$$\n\n')

  return <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>{formatted}</Markdown>
}
