为以下概念创建一个交互式学习页面。

---

## 概念信息

**概念名称**: {{conceptName}}
**学科**: {{subject}}
**概念概述**: {{conceptOverview}}
**核心要点**: {{keyPoints}}

---

## 科学约束

以下约束必须在所有JavaScript逻辑和可视化中严格遵守：

{{scientificConstraints}}

---

## 交互式设计思路

{{designIdea}}

---

## 语言

**页面语言**: {{language}}

（所有UI文本、标签、说明和描述必须使用此语言）

---

## 要求

1. 完整的自包含HTML5文档
2. 通过CDN使用Tailwind CSS进行样式设计
3. 纯JavaScript实现所有交互
4. 数学公式使用LaTeX格式：行内 `\(...\)`，显示 `\[...\]`
5. 不要包含KaTeX——它会自动注入
6. 所有模拟必须严格遵循上述科学约束
7. 聚焦交互式可视化，文字最少

直接返回完整的HTML文档。