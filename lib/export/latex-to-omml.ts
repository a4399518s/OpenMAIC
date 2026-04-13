import temml from 'temml';
import { mml2omml } from 'mathml2omml';
import { createLogger } from '@/lib/logger';

const log = createLogger('LatexToOmml');

/**
 * Strip MathML elements unsupported by mathml2omml (e.g. `<mpadded>`),
 * replacing them with their inner content.
 * 移除mathml2omml不支持的MathML元素（例如`<mpadded>`），用其内部内容替换。
 */
function stripUnsupportedMathML(mathml: string): string {
  const unsupported = ['mpadded'];
  let result = mathml;
  for (const tag of unsupported) {
    result = result.replace(new RegExp(`<${tag}[^>]*>`, 'g'), '');
    result = result.replace(new RegExp(`</${tag}>`, 'g'), '');
  }
  return result;
}

/**
 * Build <a:rPr> for math runs. PowerPoint requires Cambria Math font.
 * @param szHundredths - font size in hundredths of a point (e.g. 1200 = 12pt). Omit for no sz.
 * 为数学文本构建<a:rPr>。PowerPoint需要Cambria Math字体。
 * @param szHundredths - 字体大小，以百分之一磅为单位（例如1200 = 12pt）。省略则不使用sz。
 */
function buildMathRPr(szHundredths?: number): string {
  const szAttr = szHundredths ? ` sz="${szHundredths}"` : '';
  return (
    `<a:rPr lang="en-US" i="1"${szAttr}>` +
    '<a:latin typeface="Cambria Math" panose="02040503050406030204" charset="0"/>' +
    '<a:cs typeface="Cambria Math" panose="02040503050406030204" charset="0"/>' +
    '</a:rPr>'
  );
}

/**
 * Post-process OMML for PPTX compatibility:
 * 1. Strip xmlns:w (wordprocessingml is DOCX-only, not valid in PPTX)
 * 2. Strip redundant xmlns:m (already declared at <p:sld> level)
 * 3. Inject <a:rPr> with Cambria Math font (and optional sz) into <m:r> and <m:ctrlPr>
 * 为PPTX兼容性后处理OMML：
 * 1. 移除xmlns:w（wordprocessingml仅适用于DOCX，在PPTX中无效）
 * 2. 移除冗余的xmlns:m（已在<p:sld>级别声明）
 * 3. 将带有Cambria Math字体的<a:rPr>（以及可选的sz）注入到<m:r>和<m:ctrlPr>
 */
function postProcessOmml(omml: string, szHundredths?: number): string {
  let result = omml;
  const rpr = buildMathRPr(szHundredths);

  // Strip DOCX-only xmlns:w and redundant xmlns:m from <m:oMath>
  // 移除仅适用于DOCX的xmlns:w和冗余的xmlns:m（来自<m:oMath>）
  result = result.replace(/ xmlns:w="[^"]*"/g, '');
  result = result.replace(/ xmlns:m="[^"]*"/g, '');

  // Insert <a:rPr> before <m:t> inside <m:r> (only if not already present)
  // 在<m:r>内的<m:t>前插入<a:rPr>（仅在尚未存在时）
  result = result.replace(/<m:r>(\s*)<m:t/g, `<m:r>$1${rpr}$1<m:t`);

  // Fill empty <m:ctrlPr/> with <a:rPr>
  // 用<a:rPr>填充空的<m:ctrlPr/>
  result = result.replace(/<m:ctrlPr\/>/g, `<m:ctrlPr>${rpr}</m:ctrlPr>`);

  // Fill empty <m:ctrlPr></m:ctrlPr> with <a:rPr>
  // 用<a:rPr>填充空的<m:ctrlPr></m:ctrlPr>
  result = result.replace(/<m:ctrlPr><\/m:ctrlPr>/g, `<m:ctrlPr>${rpr}</m:ctrlPr>`);

  return result;
}

/**
 * Convert a LaTeX string to OMML (Office Math Markup Language) XML.
 *
 * Pipeline: LaTeX → MathML (temml) → strip unsupported → OMML (mathml2omml) → inject font props
 *
 * @param latex - LaTeX math expression (without delimiters)
 * @param fontSize - Optional font size in points (e.g. 12). Applied as sz on every <a:rPr> in the OMML.
 * @returns OMML XML string (an `<m:oMath>` element), or `null` if conversion fails
 * 将LaTeX字符串转换为OMML（Office Math Markup Language）XML。
 *
 * 流程：LaTeX → MathML (temml) → 移除不支持的元素 → OMML (mathml2omml) → 注入字体属性
 *
 * @param latex - LaTeX数学表达式（不带定界符）
 * @param fontSize - 可选的字体大小（以磅为单位，例如12）。作为sz应用到OMML中的每个<a:rPr>。
 * @returns OMML XML字符串（一个`<m:oMath>`元素），如果转换失败则返回null
 */
export function latexToOmml(latex: string, fontSize?: number): string | null {
  try {
    const mathml = temml.renderToString(latex);
    const cleaned = stripUnsupportedMathML(mathml);
    const omml = String(mml2omml(cleaned));
    const szHundredths = fontSize ? Math.round(fontSize * 100) : undefined;
    return postProcessOmml(omml, szHundredths);
  } catch {
    log.warn(`Failed to convert: "${latex}"`);
    return null;
  }
}
