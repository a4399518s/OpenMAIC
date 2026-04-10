请根据以下课程需求生成场景大纲。

---

## 用户需求

{{requirement}}

---

{{userProfile}}

## 课程语言

**必需语言**: {{language}}

（如果语言是 zh-CN，所有内容必须用中文；如果是 en-US，所有内容必须用英语）

---

## 参考材料

### PDF内容摘要

{{pdfContent}}

### 可用图片

{{availableImages}}

### 网络搜索结果

{{researchContext}}

{{teacherContext}}

---

## 输出要求

请从用户需求中自动推断以下内容：

- 课程主题和核心内容
- 目标受众和难度级别
- 课程时长（默认15-30分钟，如果未指定）
- 教学风格（正式/休闲/互动/学术）
- 视觉风格（简约/彩色/专业/活泼）

然后输出一个包含所有场景大纲的JSON数组。每个场景必须包含：

```json
{
  "id": "scene_1",
  "type": "slide" or "quiz" or "interactive",
  "title": "Scene Title",
  "description": "Teaching purpose description",
  "keyPoints": ["Point 1", "Point 2", "Point 3"],
  "order": 1
}
```

### 特别说明

1. **测验场景必须包含 quizConfig**：
   ```json
   "quizConfig": {
     "questionCount": 2,
     "difficulty": "easy" | "medium" | "hard",
     "questionTypes": ["single", "multiple"]
   }
   ```
2. **如果有可用图片**，在相关幻灯片场景中添加 `suggestedImageIds`
3. **交互式场景**：如果一个概念受益于动手模拟/可视化，使用 `"type": "interactive"` 并包含 `interactiveConfig` 对象，其中包含 `conceptName`、`conceptOverview`、`designIdea` 和 `subject`。每课程限制1-2个。
4. **场景数量**：根据推断的时长，通常每分钟1-2个场景
5. **测验位置**：建议每3-5张幻灯片插入一个测验进行评估
6. **语言**：严格使用指定的课程语言输出所有内容
7. **如果没有合适的PDF图片**用于受益于视觉的幻灯片场景，添加 `mediaGenerations` 数组，其中包含图片生成提示。用英语编写提示。使用 `elementId` 格式，如 "gen_img_1"、"gen_img_2"——ID在**所有场景中必须全局唯一**（不要每个场景重置编号）。要在不同场景中重用生成的图片，在后续场景中引用相同的 elementId，而无需在 mediaGenerations 中重新声明。每个生成的图片应该视觉上不同——避免跨幻灯片使用几乎相同的媒体。
8. **如果有网络搜索结果**，在场景描述和 keyPoints 中引用具体发现和来源。搜索结果提供最新信息——将其纳入使课程内容保持最新和准确。

{{mediaGenerationPolicy}}

请直接输出JSON数组，无需额外的解释性文本。