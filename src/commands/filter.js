import { Command } from 'commander';
import chalk from 'chalk';
import { getAllFonts, FONT_CATEGORIES, getCategoryStats } from '../fontScanner.js';
import { printBanner, renderFontRow, renderStats, renderHeader, printInfo, printSuccess, printWarning, printError } from '../renderer.js';

const filterCommand = new Command('filter');

filterCommand
  .description('按名称关键词、字体风格等条件筛选字体')
  .option('-k, --keyword <keyword>', '字体名称关键词（支持中英文）')
  .option('-c, --category <type>', '按分类过滤: serif/sans/mono/hand/display/symbol/unknown')
  .option('-s, --style <style>', '按风格过滤: bold/italic/light/regular/medium/black')
  .option('-b, --bold', '仅显示粗体字体')
  .option('-i, --italic', '仅显示斜体字体')
  .option('--no-bold', '排除粗体字体')
  .option('--no-italic', '排除斜体字体')
  .option('--regular-only', '仅显示常规字体（非粗体、非斜体）')
  .option('-l, --limit <number>', '限制显示数量', parseInt)
  .option('--group-by-category', '按分类分组显示')
  .option('--show-sample', '显示字体采样文本')
  .option('-o, --output <format>', '输出格式: table/json/csv', 'table')
  .option('--no-progress', '隐藏进度条')
  .action(async (options) => {
    try {
      printBanner();

      const hasAnyFilter = options.keyword || options.category || options.style ||
        options.bold || options.italic ||
        options.noBold === false || options.noItalic === false ||
        options.regularOnly;

      if (!hasAnyFilter) {
        printWarning('请至少指定一个筛选条件');
        console.log(chalk.cyan('\n可用筛选选项:'));
        console.log(chalk.white('  -k, --keyword <关键词>    字体名称关键词搜索'));
        console.log(chalk.white('  -c, --category <分类>     字体分类: serif/sans/mono/hand/display/symbol'));
        console.log(chalk.white('  -s, --style <风格>        字体风格: bold/italic/light/regular/medium/black'));
        console.log(chalk.white('  -b, --bold                仅显示粗体'));
        console.log(chalk.white('  -i, --italic              仅显示斜体'));
        console.log(chalk.white('  --regular-only            仅显示常规字体'));
        console.log(chalk.white('\n示例:'));
        console.log(chalk.green('  $ font-preview filter -k "微软" -c sans'));
        console.log(chalk.green('  $ font-preview filter -b -l 20'));
        process.exit(0);
      }

      console.log(chalk.cyan('\n🔍 正在扫描系统字体...\n'));
      const fonts = await getAllFonts(options.progress !== false);

      let filtered = fonts;
      const appliedFilters = [];

      if (options.keyword) {
        const kw = options.keyword.toLowerCase();
        filtered = filtered.filter(f =>
          f.name.toLowerCase().includes(kw) ||
          f.family.toLowerCase().includes(kw) ||
          f.style.toLowerCase().includes(kw)
        );
        appliedFilters.push(`关键词:"${options.keyword}"`);
      }

      if (options.category) {
        const categoryMap = {
          'serif': FONT_CATEGORIES.SERIF,
          'sans': FONT_CATEGORIES.SANS_SERIF,
          'mono': FONT_CATEGORIES.MONOSPACE,
          'hand': FONT_CATEGORIES.HANDWRITING,
          'display': FONT_CATEGORIES.DISPLAY,
          'symbol': FONT_CATEGORIES.SYMBOL,
          'unknown': FONT_CATEGORIES.UNKNOWN
        };
        const target = categoryMap[options.category.toLowerCase()];
        if (target) {
          filtered = filtered.filter(f => f.category === target);
          appliedFilters.push(`分类:${target}`);
        } else {
          printError(`无效分类: ${options.category}`);
          process.exit(1);
        }
      }

      if (options.style) {
        const styleKw = options.style.toLowerCase();
        filtered = filtered.filter(f => f.style.toLowerCase().includes(styleKw));
        appliedFilters.push(`风格:"${options.style}"`);
      }

      if (options.bold) {
        filtered = filtered.filter(f => f.isBold);
        appliedFilters.push('粗体');
      }
      if (options.noBold === false) {
        filtered = filtered.filter(f => !f.isBold);
        appliedFilters.push('排除粗体');
      }

      if (options.italic) {
        filtered = filtered.filter(f => f.isItalic);
        appliedFilters.push('斜体');
      }
      if (options.noItalic === false) {
        filtered = filtered.filter(f => !f.isItalic);
        appliedFilters.push('排除斜体');
      }

      if (options.regularOnly) {
        filtered = filtered.filter(f => !f.isBold && !f.isItalic);
        appliedFilters.push('仅常规');
      }

      console.log(renderHeader('字体筛选结果', 2));
      console.log(chalk.magenta('\n🎯 筛选条件: ') + chalk.white(appliedFilters.join(' + ')));
      console.log(chalk.cyan(`📋 匹配数量: ${filtered.length} / ${fonts.length} (${((filtered.length / fonts.length) * 100).toFixed(1)}%)\n`));

      if (filtered.length === 0) {
        printWarning('没有匹配的字体，请调整筛选条件');
        const stats = getCategoryStats(fonts);
        console.log(renderStats(stats, fonts.length));
        process.exit(0);
      }

      let displayFonts = filtered;
      if (options.limit && options.limit > 0) {
        displayFonts = filtered.slice(0, options.limit);
        printInfo(`限制显示前 ${options.limit} 款 (共 ${filtered.length} 款匹配)`);
      }

      if (options.output === 'json') {
        const jsonOutput = JSON.stringify(displayFonts, null, 2);
        console.log(jsonOutput);
        printSuccess(`已输出 ${displayFonts.length} 款字体的 JSON 数据`);
        return;
      }

      if (options.output === 'csv') {
        const headers = ['序号', '字体名称', '字族', '风格', '分类', '粗体', '斜体'];
        const rows = displayFonts.map((f, i) => [
          i + 1, f.name, f.family, f.style, f.category,
          f.isBold ? '是' : '否', f.isItalic ? '是' : '否'
        ]);
        console.log(headers.join(','));
        rows.forEach(r => console.log(r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')));
        printSuccess(`已输出 ${displayFonts.length} 款字体的 CSV 数据`);
        return;
      }

      if (options.groupByCategory) {
        const groups = {};
        for (const font of displayFonts) {
          if (!groups[font.category]) groups[font.category] = [];
          groups[font.category].push(font);
        }

        for (const category of Object.values(FONT_CATEGORIES)) {
          const group = groups[category];
          if (group && group.length > 0) {
            console.log(chalk.bold(`\n📂 ${category} (${group.length} 款)`));
            console.log(chalk.gray('─'.repeat(80)));
            group.forEach((font, idx) => {
              console.log(renderFontRow(font, idx));
              if (options.showSample) {
                console.log(chalk.gray(`   ↳ 示例: The quick brown fox 敏捷的棕色狐狸`));
              }
            });
          }
        }
      } else {
        console.log(chalk.gray('─'.repeat(90)));
        console.log(
          chalk.gray('序号'.padEnd(6)) +
          chalk.gray('│') + chalk.cyan('字体名称'.padEnd(40)) +
          chalk.gray('│') + chalk.magenta('风格'.padEnd(12)) +
          chalk.gray('│') + chalk.yellow('分类')
        );
        console.log(chalk.gray('─'.repeat(90)));

        displayFonts.forEach((font, idx) => {
          const colorFn = (text) => {
            const colors = {
              [FONT_CATEGORIES.SERIF]: chalk.yellow,
              [FONT_CATEGORIES.SANS_SERIF]: chalk.green,
              [FONT_CATEGORIES.MONOSPACE]: chalk.cyan,
              [FONT_CATEGORIES.HANDWRITING]: chalk.magenta,
              [FONT_CATEGORIES.DISPLAY]: chalk.blue,
              [FONT_CATEGORIES.SYMBOL]: chalk.gray,
              [FONT_CATEGORIES.UNKNOWN]: chalk.white
            };
            return (colors[font.category] || chalk.white)(text);
          };

          console.log(
            chalk.gray(String(idx + 1).padStart(4) + '. ') +
            chalk.gray('│') + colorFn(font.name.padEnd(38)) +
            chalk.gray('│') + chalk.white(font.style.padEnd(10)) +
            chalk.gray('│') + colorFn.inverse(` ${font.category} `)
          );

          if (options.showSample) {
            console.log(chalk.gray('        │ ' + chalk.italic('  Aa 你好世界 123 The quick brown fox...')));
          }
        });

        console.log(chalk.gray('─'.repeat(90)));
      }

      const stats = getCategoryStats(fonts);
      console.log(renderStats(stats, fonts.length));
      printSuccess(`筛选完成: ${filtered.length} 款字体匹配条件`);

    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

export default filterCommand;
