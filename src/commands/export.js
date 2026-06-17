import { Command } from 'commander';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { getAllFonts, FONT_CATEGORIES, getCategoryStats, getFontPaths, scanFontDirectory } from '../fontScanner.js';
import { printBanner, renderHeader, printInfo, printSuccess, printError, printWarning } from '../renderer.js';

const exportCommand = new Command('export');

exportCommand
  .description('批量生成字体采样文本，导出字体名称清单JSON/CSV/Markdown')
  .option('-o, --output <path>', '输出文件路径', 'fonts-export.json')
  .option('-f, --format <format>', '输出格式: json/csv/md/txt/html', 'json')
  .option('-t, --text <sample>', '采样文本内容', 'Hello World! 你好世界！123 你好，世界！ The quick brown fox jumps over the lazy dog.')
  .option('-c, --category <type>', '仅导出指定分类: serif/sans/mono/hand/display/symbol')
  .option('-k, --keyword <keyword>', '按关键词过滤字体')
  .option('--include-paths', '包含字体文件路径信息（需要额外扫描）')
  .option('--include-samples', '在导出数据中包含采样文本')
  .option('--grouped', '按分类分组导出（仅 JSON/Markdown）')
  .option('--limit <number>', '限制导出数量', parseInt)
  .option('--no-progress', '隐藏进度条')
  .action(async (options) => {
    try {
      printBanner();

      console.log(renderHeader('字体导出模式', 2));

      const format = options.format.toLowerCase();
      const validFormats = ['json', 'csv', 'md', 'txt', 'html'];
      if (!validFormats.includes(format)) {
        printError(`不支持的格式: ${format}，支持的格式: ${validFormats.join(', ')}`);
        process.exit(1);
      }

      console.log(chalk.cyan('\n🔍 正在扫描系统字体...\n'));
      const fonts = await getAllFonts(options.progress !== false);

      let filteredFonts = fonts;
      const filterInfo = [];

      if (options.category) {
        const categoryMap = {
          'serif': FONT_CATEGORIES.SERIF,
          'sans': FONT_CATEGORIES.SANS_SERIF,
          'mono': FONT_CATEGORIES.MONOSPACE,
          'hand': FONT_CATEGORIES.HANDWRITING,
          'display': FONT_CATEGORIES.DISPLAY,
          'symbol': FONT_CATEGORIES.SYMBOL
        };
        const target = categoryMap[options.category.toLowerCase()];
        if (target) {
          filteredFonts = filteredFonts.filter(f => f.category === target);
          filterInfo.push(`分类: ${target}`);
        }
      }

      if (options.keyword) {
        const kw = options.keyword.toLowerCase();
        filteredFonts = filteredFonts.filter(f =>
          f.name.toLowerCase().includes(kw) || f.family.toLowerCase().includes(kw)
        );
        filterInfo.push(`关键词: "${options.keyword}"`);
      }

      if (options.limit && options.limit > 0) {
        filteredFonts = filteredFonts.slice(0, options.limit);
        filterInfo.push(`数量限制: ${options.limit}`);
      }

      if (filterInfo.length > 0) {
        printInfo(`筛选条件: ${filterInfo.join(' | ')}`);
      }

      let fontData = filteredFonts.map(f => ({ ...f }));

      if (options.includePaths) {
        printInfo('正在扫描字体文件路径（可能需要一些时间）...');
        const fontPaths = getFontPaths();
        const allFontFiles = [];
        for (const fp of fontPaths) {
          allFontFiles.push(...scanFontDirectory(fp));
        }

        for (const font of fontData) {
          const familyName = font.family.toLowerCase();
          const matchedFiles = allFontFiles.filter(ff => {
            const baseName = path.basename(ff.name, path.extname(ff.name)).toLowerCase();
            return baseName.includes(familyName) || familyName.includes(baseName.replace(/[-_\s]/g, ''));
          });
          if (matchedFiles.length > 0) {
            font.filePath = matchedFiles[0].path;
            font.fileExt = matchedFiles[0].ext;
          }
        }
      }

      if (options.includeSamples) {
        for (const font of fontData) {
          font.sampleText = options.text;
        }
      }

      let outputContent = '';
      let outputPath = options.output;

      const outputDir = path.dirname(outputPath);
      if (outputDir && outputDir !== '.' && !fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      if (format === 'json') {
        if (!outputPath.toLowerCase().endsWith('.json')) {
          outputPath += '.json';
        }

        let exportData;
        if (options.grouped) {
          exportData = {
            exportDate: new Date().toISOString(),
            platform: os.platform(),
            totalFonts: fontData.length,
            categories: {},
            sampleText: options.text
          };
          for (const category of Object.values(FONT_CATEGORIES)) {
            const categoryFonts = fontData.filter(f => f.category === category);
            if (categoryFonts.length > 0) {
              exportData.categories[category] = categoryFonts;
            }
          }
        } else {
          exportData = {
            exportDate: new Date().toISOString(),
            platform: os.platform(),
            totalFonts: fontData.length,
            sampleText: options.text,
            fonts: fontData
          };
        }
        outputContent = JSON.stringify(exportData, null, 2);
      } else if (format === 'csv') {
        if (!outputPath.toLowerCase().endsWith('.csv')) {
          outputPath += '.csv';
        }
        const headers = ['序号', '字体名称', '字族', '风格', '分类', '粗体', '斜体'];
        if (options.includePaths) headers.push('文件路径', '文件类型');
        if (options.includeSamples) headers.push('采样文本');

        const rows = [headers.join(',')];
        fontData.forEach((f, i) => {
          const row = [
            i + 1, escapeCSV(f.name), escapeCSV(f.family), escapeCSV(f.style),
            escapeCSV(f.category), f.isBold ? '是' : '否', f.isItalic ? '是' : '否'
          ];
          if (options.includePaths) {
            row.push(escapeCSV(f.filePath || ''), escapeCSV(f.fileExt || ''));
          }
          if (options.includeSamples) {
            row.push(escapeCSV(options.text));
          }
          rows.push(row.join(','));
        });
        outputContent = '\uFEFF' + rows.join('\n');
      } else if (format === 'md' || format === 'txt') {
        if (!outputPath.toLowerCase().endsWith('.md') && !outputPath.toLowerCase().endsWith('.txt')) {
          outputPath += '.' + format;
        }
        const lines = [];
        lines.push('# 系统字体清单');
        lines.push('');
        lines.push(`> 导出时间: ${new Date().toLocaleString()}`);
        lines.push(`> 操作系统: ${os.platform()}`);
        lines.push(`> 字体数量: **${fontData.length}** 款`);
        lines.push('');

        const stats = getCategoryStats(fontData);
        lines.push('## 分类统计');
        lines.push('');
        lines.push('| 分类 | 数量 | 占比 |');
        lines.push('|------|------|------|');
        for (const [cat, count] of Object.entries(stats)) {
          if (count > 0) {
            const pct = ((count / fontData.length) * 100).toFixed(1);
            lines.push(`| ${cat} | ${count} | ${pct}% |`);
          }
        }
        lines.push('');

        lines.push('## 采样文本');
        lines.push('');
        lines.push(`> ${options.text}`);
        lines.push('');

        if (options.grouped) {
          for (const category of Object.values(FONT_CATEGORIES)) {
            const catFonts = fontData.filter(f => f.category === category);
            if (catFonts.length > 0) {
              lines.push(`## ${category} (${catFonts.length})`);
              lines.push('');
              lines.push('| # | 字体名称 | 风格 | 粗体 | 斜体 |');
              lines.push('|---|----------|------|------|------|');
              catFonts.forEach((f, i) => {
                lines.push(`| ${i + 1} | ${f.name} | ${f.style} | ${f.isBold ? '✓' : ''} | ${f.isItalic ? '✓' : ''} |`);
              });
              lines.push('');
            }
          }
        } else {
          lines.push('## 完整列表');
          lines.push('');
          lines.push('| # | 字体名称 | 字族 | 风格 | 分类 | 粗体 | 斜体 |');
          lines.push('|---|----------|------|------|------|------|------|');
          fontData.forEach((f, i) => {
            lines.push(`| ${i + 1} | ${f.name} | ${f.family} | ${f.style} | ${f.category} | ${f.isBold ? '✓' : ''} | ${f.isItalic ? '✓' : ''} |`);
          });
        }

        outputContent = lines.join('\n');
      } else if (format === 'html') {
        if (!outputPath.toLowerCase().endsWith('.html')) {
          outputPath += '.html';
        }
        outputContent = generateHTML(fontData, options.text, getCategoryStats(fontData));
      }

      fs.writeFileSync(outputPath, outputContent, 'utf-8');

      const fileSize = (fs.statSync(outputPath).size / 1024).toFixed(2);
      const absolutePath = path.resolve(outputPath);

      console.log(chalk.green('\n' + '═'.repeat(70)));
      console.log(chalk.bold.green('✅ 导出成功!'));
      console.log(chalk.green('═'.repeat(70)));
      console.log(chalk.cyan('📄 格式:       ') + chalk.white(format.toUpperCase()));
      console.log(chalk.cyan('📁 文件路径:   ') + chalk.white.underline(absolutePath));
      console.log(chalk.cyan('📦 文件大小:   ') + chalk.white(`${fileSize} KB`));
      console.log(chalk.cyan('🔤 字体数量:   ') + chalk.white.bold(`${fontData.length} 款`));
      if (options.includeSamples) {
        console.log(chalk.cyan('📝 采样文本:   ') + chalk.white(options.text.slice(0, 40) + (options.text.length > 40 ? '...' : '')));
      }
      console.log(chalk.cyan('🕐 导出时间:   ') + chalk.white(new Date().toLocaleString()));
      console.log(chalk.green('═'.repeat(70)));

      if (format === 'json' || format === 'csv') {
        printInfo(`可以使用 "list" 或 "preview" 命令查看字体预览效果`);
      }

    } catch (error) {
      printError(`导出失败: ${error.message}`);
      process.exit(1);
    }
  });

function escapeCSV(str) {
  if (str == null) return '';
  const s = String(str);
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function generateHTML(fonts, sampleText, stats) {
  const categoryColors = {
    [FONT_CATEGORIES.SERIF]: '#f59e0b',
    [FONT_CATEGORIES.SANS_SERIF]: '#10b981',
    [FONT_CATEGORIES.MONOSPACE]: '#06b6d4',
    [FONT_CATEGORIES.HANDWRITING]: '#8b5cf6',
    [FONT_CATEGORIES.DISPLAY]: '#3b82f6',
    [FONT_CATEGORIES.SYMBOL]: '#6b7280',
    [FONT_CATEGORIES.UNKNOWN]: '#9ca3af'
  };

  const grouped = {};
  for (const f of fonts) {
    if (!grouped[f.category]) grouped[f.category] = [];
    grouped[f.category].push(f);
  }

  let sections = '';
  for (const [cat, list] of Object.entries(grouped)) {
    const color = categoryColors[cat] || '#999';
    let items = '';
    list.forEach(f => {
      items += `
        <div class="font-card">
          <div class="font-header" style="border-left: 4px solid ${color}">
            <span class="font-name" style="font-family: '${f.name}'">${f.name}</span>
            <span class="font-tags">
              <span class="tag" style="background: ${color}22; color: ${color}">${f.category}</span>
              ${f.isBold ? '<span class="tag tag-bold">粗体</span>' : ''}
              ${f.isItalic ? '<span class="tag tag-italic">斜体</span>' : ''}
              <span class="tag tag-style">${f.style}</span>
            </span>
          </div>
          <div class="font-sample" style="font-family: '${f.name}'">
            <div class="sample-lg">${sampleText}</div>
            <div class="sample-md">${sampleText}</div>
            <div class="sample-sm">${sampleText}</div>
          </div>
        </div>`;
    });
    sections += `
      <section>
        <h2 style="color: ${color}">${cat} <span class="count">${list.length}</span></h2>
        <div class="font-grid">${items}</div>
      </section>`;
  }

  let statsRows = '';
  for (const [cat, count] of Object.entries(stats)) {
    if (count > 0) {
      const color = categoryColors[cat] || '#999';
      const pct = ((count / fonts.length) * 100).toFixed(1);
      statsRows += `<div class="stat-row">
        <span class="stat-cat" style="color: ${color}">${cat}</span>
        <div class="stat-bar-bg"><div class="stat-bar" style="width: ${pct}%; background: ${color}"></div></div>
        <span class="stat-count">${count} (${pct}%)</span>
      </div>`;
    }
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>系统字体预览 - 共 ${fonts.length} 款</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; background: #f8fafc; color: #1e293b; }
  header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; text-align: center; }
  header h1 { font-size: 2rem; margin-bottom: 0.5rem; }
  header .subtitle { opacity: 0.9; font-size: 0.95rem; }
  main { max-width: 1400px; margin: 0 auto; padding: 2rem; }
  .stats { background: white; border-radius: 12px; padding: 1.5rem; margin-bottom: 2rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  .stats h2 { margin-bottom: 1rem; font-size: 1.25rem; }
  .stat-row { display: flex; align-items: center; gap: 1rem; margin: 0.5rem 0; }
  .stat-cat { width: 100px; font-weight: 500; }
  .stat-bar-bg { flex: 1; height: 20px; background: #f1f5f9; border-radius: 10px; overflow: hidden; }
  .stat-bar { height: 100%; border-radius: 10px; transition: width 0.3s; }
  .stat-count { width: 120px; text-align: right; color: #64748b; font-weight: 500; }
  section { margin-bottom: 2.5rem; }
  section h2 { font-size: 1.5rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }
  .count { background: #e2e8f0; padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.85rem; color: #475569; }
  .font-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(400px, 1fr)); gap: 1rem; }
  .font-card { background: white; border-radius: 10px; padding: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); transition: transform 0.2s, box-shadow 0.2s; }
  .font-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
  .font-header { padding-left: 0.75rem; margin-bottom: 0.75rem; display: flex; justify-content: space-between; align-items: flex-start; }
  .font-name { font-weight: 600; font-size: 1.1rem; }
  .font-tags { display: flex; flex-wrap: wrap; gap: 0.25rem; }
  .tag { font-size: 0.75rem; padding: 0.15rem 0.5rem; border-radius: 4px; }
  .tag-bold { background: #fee2e2; color: #dc2626; }
  .tag-italic { background: #fef3c7; color: #d97706; }
  .tag-style { background: #e0e7ff; color: #4f46e5; }
  .font-sample { line-height: 1.6; }
  .sample-lg { font-size: 1.5rem; margin-bottom: 0.25rem; }
  .sample-md { font-size: 1.1rem; color: #475569; margin-bottom: 0.25rem; }
  .sample-sm { font-size: 0.85rem; color: #64748b; }
  footer { text-align: center; padding: 2rem; color: #94a3b8; font-size: 0.85rem; }
  .sample-text-box { background: white; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; border-left: 4px solid #667eea; }
  .sample-text-box .label { font-size: 0.75rem; color: #667eea; text-transform: uppercase; font-weight: 600; margin-bottom: 0.25rem; }
</style>
</head>
<body>
  <header>
    <h1>🔤 系统字体预览</h1>
    <div class="subtitle">共发现 ${fonts.length} 款字体 · 导出于 ${new Date().toLocaleString()}</div>
  </header>
  <main>
    <div class="sample-text-box">
      <div class="label">采样文本 Sample Text</div>
      <div style="font-size: 1.1rem">${sampleText}</div>
    </div>
    <div class="stats">
      <h2>📊 分类统计</h2>
      ${statsRows}
    </div>
    ${sections}
  </main>
  <footer>
    🔒 100% 本地生成 · 字体预览 CLI 工具
  </footer>
</body>
</html>`;
}

export default exportCommand;
