# 生成需求

## 场景信息

- **标题**: {{title}}
- **描述**: {{description}}
- **核心要点**:
  {{keyPoints}}

{{teacherContext}}

## 可用资源

- **可用图片**: {{assignedImages}}
- **画布尺寸**: {{canvas_width}} × {{canvas_height}} 像素

## 输出要求

根据上述场景信息，为一页生成完整的 Canvas/PPT 组件。

**语言要求**：所有生成的文本内容必须与上述标题和描述使用相同的语言。

**必须遵守**：

1. 直接输出纯JSON，无需任何解释或描述
2. 不要用 ```json 代码块包裹
3. 不要在JSON前后添加任何文本
4. 确保JSON格式正确，可直接解析
5. 图片元素使用提供的 image_id（如 `img_001`）作为 `src` 字段
6. 所有 TextElement 的 `height` 值必须来自系统提示中的快速参考表

**输出结构示例**：
{"background":{"type":"solid","color":"#ffffff"},"elements":[{"id":"title_001","type":"text","left":60,"top":50,"width":880,"height":76,"content":"<p style=\"font-size:32px;\"><strong>Title Content</strong></p>","defaultFontName":"","defaultColor":"#333333"},{"id":"content_001","type":"text","left":60,"top":150,"width":880,"height":130,"content":"<p style=\"font-size:18px;\">• Point One</p><p style=\"font-size:18px;\">• Point Two</p><p style=\"font-size:18px;\">• Point Three</p>","defaultFontName":"","defaultColor":"#333333"}]}