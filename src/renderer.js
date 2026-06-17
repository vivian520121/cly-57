import chalk from 'chalk';
import { FONT_CATEGORIES } from './fontScanner.js';

const CATEGORY_COLORS = {
  [FONT_CATEGORIES.SERIF]: chalk.yellow,
  [FONT_CATEGORIES.SANS_SERIF]: chalk.green,
  [FONT_CATEGORIES.MONOSPACE]: chalk.cyan,
  [FONT_CATEGORIES.HANDWRITING]: chalk.magenta,
  [FONT_CATEGORIES.DISPLAY]: chalk.blue,
  [FONT_CATEGORIES.SYMBOL]: chalk.gray,
  [FONT_CATEGORIES.UNKNOWN]: chalk.white
};

const CATEGORY_ICONS = {
  [FONT_CATEGORIES.SERIF]: '🔤',
  [FONT_CATEGORIES.SANS_SERIF]: '🅰️',
  [FONT_CATEGORIES.MONOSPACE]: '⌨️',
  [FONT_CATEGORIES.HANDWRITING]: '✍️',
  [FONT_CATEGORIES.DISPLAY]: '🎨',
  [FONT_CATEGORIES.SYMBOL]: '✨',
  [FONT_CATEGORIES.UNKNOWN]: '❓'
};

const FONT_SAMPLE_SIZES = ['小', '中', '大', '特大'];

const ASCII_BANNER = `
╔══════════════════════════════════════════════════╗
║    🔤  FONT PREVIEW CLI - 本地字体预览工具       ║
║    🔒  100% 本地处理，零数据上传                  ║
╚══════════════════════════════════════════════════╝
`;

export function printBanner() {
  console.log(chalk.cyan(ASCII_BANNER));
}

export function getCategoryColor(category) {
  return CATEGORY_COLORS[category] || chalk.white;
}

export function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || '❓';
}

export function renderFontRow(font, index, options = {}) {
  const color = getCategoryColor(font.category);
  const icon = getCategoryIcon(font.category);
  const showIndex = options.showIndex !== false;

  const indexStr = showIndex ? chalk.gray(`[${String(index + 1).padStart(3, '0')}] `) : '';
  const iconStr = `${icon} `;
  const nameStr = color.bold(font.name);
  const styleStr = chalk.gray(`(${font.style})`);
  const categoryTag = color.inverse(` ${font.category} `);

  return `${indexStr}${iconStr}${nameStr} ${styleStr} ${categoryTag}`;
}

export function renderFontSample(fontName, text, options = {}) {
  const samples = [];
  const useColor = options.color !== false;

  const renderLine = (label, content, sizeLevel) => {
    const decorations = [];
    if (sizeLevel >= 2) decorations.push(chalk.bold);
    if (sizeLevel >= 3) decorations.push(chalk.underline);
    if (sizeLevel === 0) decorations.push(chalk.dim);

    let rendered = content;
    for (const deco of decorations) {
      if (useColor) rendered = deco(rendered);
    }

    const spacer = useColor ? chalk.gray('│') : '│';
    const labelCol = useColor ? chalk.magenta(label.padEnd(6)) : label.padEnd(6);
    const fontCol = useColor ? chalk.cyan(fontName.padEnd(25)) : fontName.padEnd(25);

    return `${labelCol}${spacer} ${fontCol}${spacer} ${rendered}`;
  };

  samples.push(renderLine(FONT_SAMPLE_SIZES[0], text, 0));
  samples.push(renderLine(FONT_SAMPLE_SIZES[1], text, 1));
  samples.push(renderLine(FONT_SAMPLE_SIZES[2], text, 2));
  samples.push(renderLine(FONT_SAMPLE_SIZES[3], text, 3));

  return samples;
}

export function renderSeparator(width = 60) {
  const sep = '─'.repeat(width);
  return chalk.gray(sep);
}

export function renderHeader(text, level = 1) {
  if (level === 1) {
    return chalk.bold.cyan(`\n${'═'.repeat(60)}\n  ${text}\n${'═'.repeat(60)}`);
  } else if (level === 2) {
    return chalk.bold.yellow(`\n┌${'─'.repeat(58)}┐\n│ ${text}\n└${'─'.repeat(58)}┘`);
  }
  return chalk.bold(`\n--- ${text} ---`);
}

export function renderStats(stats, total) {
  const lines = [];
  lines.push(chalk.bold('\n📊 字体分类统计:'));
  lines.push(chalk.gray('─'.repeat(50)));

  for (const [category, count] of Object.entries(stats)) {
    if (count > 0) {
      const color = getCategoryColor(category);
      const icon = getCategoryIcon(category);
      const percentage = ((count / total) * 100).toFixed(1);
      const barLength = Math.round((count / total) * 30);
      const bar = '█'.repeat(barLength) + '░'.repeat(30 - barLength);

      lines.push(
        `${icon} ${color(category.padEnd(8))} ${chalk.gray(bar)} ` +
        `${color.bold(String(count).padStart(4))} ` +
        `${chalk.gray(`(${percentage}%)`)}`
      );
    }
  }

  lines.push(chalk.gray('─'.repeat(50)));
  lines.push(chalk.bold(`📦 总计: ${total} 款字体`));

  return lines.join('\n');
}

export function renderCompare(font1, font2, text) {
  const lines = [];

  lines.push(chalk.bold('\n╔══════════════════════════════════════════════════════════════╗'));
  lines.push(chalk.bold('║                     字体对比视图                              ║'));
  lines.push(chalk.bold('╠══════════════════════════╤═══════════════════════════════════╣'));

  const name1 = getCategoryColor(font1.category).bold(font1.name);
  const name2 = getCategoryColor(font2.category).bold(font2.name);
  const cat1 = getCategoryColor(font1.category).inverse(` ${font1.category} `);
  const cat2 = getCategoryColor(font2.category).inverse(` ${font2.category} `);

  lines.push(chalk.bold(`║ ${chalk.cyan('字体 A')}                    │ ${chalk.magenta('字体 B')}                             ║`));
  lines.push(chalk.gray('╟──────────────────────────┼───────────────────────────────────╢'));
  lines.push(`║ ${name1.padEnd(24)} │ ${name2.padEnd(33)} ║`);
  lines.push(`║ ${cat1}${' '.repeat(Math.max(0, 24 - font1.category.length - 2))} │ ${cat2}${' '.repeat(Math.max(0, 33 - font2.category.length - 2))} ║`);
  lines.push(chalk.gray('╠══════════════════════════╪═══════════════════════════════════╣'));

  lines.push(chalk.gray('║ ') + chalk.cyan('预览 A:') + chalk.gray('                  │ ') + chalk.magenta('预览 B:') + chalk.gray('                             ║'));
  lines.push(chalk.gray('╟──────────────────────────┼───────────────────────────────────╢'));

  const sampleText = text || 'Hello 世界! 123';
  const sample1 = sampleText;
  const sample2 = sampleText;

  lines.push(chalk.gray('║ ') + chalk.white(sample1.padEnd(24)) + chalk.gray(' │ ') + chalk.bold(sample2.padEnd(33)) + chalk.gray(' ║'));
  lines.push(chalk.gray('║ ') + chalk.dim(sample1.toLowerCase().padEnd(24)) + chalk.gray(' │ ') + chalk.underline(sample2.toUpperCase().padEnd(33)) + chalk.gray(' ║'));
  lines.push(chalk.gray('║ ') + chalk.italic(sample1.padEnd(24)) + chalk.gray(' │ ') + chalk.bold.underline(sample2.padEnd(33)) + chalk.gray(' ║'));

  lines.push(chalk.gray('╠══════════════════════════╧═══════════════════════════════════╣'));
  lines.push(chalk.gray('║ ') + chalk.yellow('💡 提示: 使用 list/filter 命令查看更多字体信息') + chalk.gray('                      ║'));
  lines.push(chalk.bold('╚══════════════════════════════════════════════════════════════╝'));

  return lines.join('\n');
}

export function printSuccess(message) {
  console.log(chalk.green(`✅ ${message}`));
}

export function printError(message) {
  console.error(chalk.red(`❌ 错误: ${message}`));
}

export function printWarning(message) {
  console.log(chalk.yellow(`⚠️  警告: ${message}`));
}

export function printInfo(message) {
  console.log(chalk.blue(`ℹ️  ${message}`));
}

export function padString(str, length, char = ' ') {
  if (str.length >= length) return str.slice(0, length);
  return str + char.repeat(length - str.length);
}
