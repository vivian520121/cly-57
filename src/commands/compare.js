import { Command } from 'commander';
import chalk from 'chalk';
import { getAllFonts, FONT_CATEGORIES } from '../fontScanner.js';
import { printBanner, renderHeader, renderCompare, printInfo, printSuccess, printError, printWarning, getCategoryColor, getCategoryIcon } from '../renderer.js';

const compareCommand = new Command('compare');

compareCommand
  .description('同时加载两款字体并排展示差异，方便字体选型')
  .argument('<fontA>', '第一款字体名称（支持模糊匹配）')
  .argument('<fontB>', '第二款字体名称（支持模糊匹配）')
  .option('-t, --text <text>', '自定义对比文本', 'Hello 世界! 123 The quick brown fox')
  .option('--no-progress', '隐藏进度条')
  .option('--detail', '显示详细属性对比')
  .option('--no-color', '禁用彩色输出')
  .action(async (fontA, fontB, options) => {
    try {
      printBanner();

      console.log(chalk.cyan('\n🔍 正在扫描系统字体...\n'));
      const fonts = await getAllFonts(options.progress !== false);

      const findFont = (query) => {
        const q = query.toLowerCase();
        let matches = fonts.filter(f =>
          f.name.toLowerCase() === q ||
          f.family.toLowerCase() === q
        );
        if (matches.length === 0) {
          matches = fonts.filter(f =>
            f.name.toLowerCase().includes(q) ||
            f.family.toLowerCase().includes(q)
          );
        }
        return matches;
      };

      const matchesA = findFont(fontA);
      const matchesB = findFont(fontB);

      if (matchesA.length === 0) {
        printError(`未找到字体 A: "${fontA}"`);
        console.log(chalk.yellow('\n💡 提示: 使用 "list" 命令查看所有字体名称'));
        process.exit(1);
      }
      if (matchesB.length === 0) {
        printError(`未找到字体 B: "${fontB}"`);
        console.log(chalk.yellow('\n💡 提示: 使用 "list" 命令查看所有字体名称'));
        process.exit(1);
      }

      const fontAObj = matchesA[0];
      const fontBObj = matchesB[0];

      if (matchesA.length > 1) {
        printWarning(`字体 A "${fontA}" 有 ${matchesA.length} 款匹配，使用最匹配的: ${fontAObj.name}`);
      }
      if (matchesB.length > 1) {
        printWarning(`字体 B "${fontB}" 有 ${matchesB.length} 款匹配，使用最匹配的: ${fontBObj.name}`);
      }

      console.log(renderCompare(fontAObj, fontBObj, options.text));

      if (options.detail) {
        console.log(renderHeader('详细属性对比', 2));

        const colorA = getCategoryColor(fontAObj.category);
        const colorB = getCategoryColor(fontBObj.category);
        const iconA = getCategoryIcon(fontAObj.category);
        const iconB = getCategoryIcon(fontBObj.category);

        const properties = [
          { label: '图标', a: iconA, b: iconB },
          { label: '完整名称', a: fontAObj.name, b: fontBObj.name, colorA: colorA, colorB: colorB },
          { label: '字族名称', a: fontAObj.family, b: fontBObj.family },
          { label: '字体风格', a: fontAObj.style, b: fontBObj.style },
          { label: '字体分类', a: fontAObj.category, b: fontBObj.category, colorA: colorA, colorB: colorB },
          { label: '是否粗体', a: fontAObj.isBold ? '✅ 是' : '❌ 否', b: fontBObj.isBold ? '✅ 是' : '❌ 否' },
          { label: '是否斜体', a: fontAObj.isItalic ? '✅ 是' : '❌ 否', b: fontBObj.isItalic ? '✅ 是' : '❌ 否' },
          { label: '分类相同', a: fontAObj.category === fontBObj.category ? '✅ 相同' : '❌ 不同',
            b: fontAObj.category === fontBObj.category ? '✅ 相同' : '❌ 不同' },
          { label: '粗体相同', a: fontAObj.isBold === fontBObj.isBold ? '✅ 相同' : '❌ 不同',
            b: fontAObj.isBold === fontBObj.isBold ? '✅ 相同' : '❌ 不同' },
          { label: '斜体相同', a: fontAObj.isItalic === fontBObj.isItalic ? '✅ 相同' : '❌ 不同',
            b: fontAObj.isItalic === fontBObj.isItalic ? '✅ 相同' : '❌ 不同' }
        ];

        const colA = 35;
        const colLabel = 14;

        console.log(chalk.gray('\n┌' + '─'.repeat(colLabel + 2) + '┬' + '─'.repeat(colA + 2) + '┬' + '─'.repeat(colA + 2) + '┐'));

        const headerRow =
          chalk.gray('│ ') + chalk.magenta('属性'.padEnd(colLabel)) +
          chalk.gray(' │ ') + chalk.cyan('字体 A'.padEnd(colA)) +
          chalk.gray(' │ ') + chalk.magenta('字体 B'.padEnd(colA)) + chalk.gray(' │');
        console.log(headerRow);

        console.log(chalk.gray('├' + '─'.repeat(colLabel + 2) + '┼' + '─'.repeat(colA + 2) + '┼' + '─'.repeat(colA + 2) + '┤'));

        for (const prop of properties) {
          const aStr = String(prop.a || '-').padEnd(colA);
          const bStr = String(prop.b || '-').padEnd(colA);
          const row =
            chalk.gray('│ ') + chalk.yellow(prop.label.padEnd(colLabel)) +
            chalk.gray(' │ ') + (prop.colorA ? prop.colorA(aStr) : chalk.white(aStr)) +
            chalk.gray(' │ ') + (prop.colorB ? prop.colorB(bStr) : chalk.white(bStr)) + chalk.gray(' │');
          console.log(row);
        }

        console.log(chalk.gray('└' + '─'.repeat(colLabel + 2) + '┴' + '─'.repeat(colA + 2) + '┴' + '─'.repeat(colA + 2) + '┘\n'));

        console.log(chalk.cyan('📝 采样文本: ') + chalk.white.bold(options.text));

        const samples = [
          { label: '常规', decorator: (t) => t },
          { label: '加粗', decorator: (t) => chalk.bold(t) },
          { label: '斜体', decorator: (t) => chalk.italic(t) },
          { label: '加粗斜体', decorator: (t) => chalk.bold.italic(t) },
          { label: '下划线', decorator: (t) => chalk.underline(t) },
          { label: '小字', decorator: (t) => chalk.dim(t) }
        ];

        console.log(chalk.gray('\n┌──────────────┬─────────────────────────────────────┬─────────────────────────────────────┐'));
        console.log(
          chalk.gray('│ ') + chalk.magenta('样式'.padEnd(12)) +
          chalk.gray(' │ ') + chalk.cyan('字体 A 预览'.padEnd(35)) +
          chalk.gray(' │ ') + chalk.magenta('字体 B 预览'.padEnd(35)) + chalk.gray(' │')
        );
        console.log(chalk.gray('├──────────────┼─────────────────────────────────────┼─────────────────────────────────────┤'));

        for (const sample of samples) {
          const sampleText = options.text.slice(0, 30);
          const textA = sample.decorator(colorA(sampleText.padEnd(35)));
          const textB = sample.decorator(colorB(sampleText.padEnd(35)));
          console.log(
            chalk.gray('│ ') + chalk.yellow(sample.label.padEnd(12)) +
            chalk.gray(' │ ') + textA +
            chalk.gray(' │ ') + textB + chalk.gray(' │')
          );
        }

        console.log(chalk.gray('└──────────────┴─────────────────────────────────────┴─────────────────────────────────────┘\n'));
      }

      printSuccess(`对比完成: ${fontAObj.name} vs ${fontBObj.name}`);
      console.log(chalk.cyan('\n💡 小提示:'));
      console.log(chalk.white('  · 使用 "preview" 命令查看更多字体预览效果'));
      console.log(chalk.white('  · 使用 "filter -k 关键词" 查找相似字体'));
      console.log(chalk.white('  · 使用 "export -f html" 导出精美的 HTML 预览页面'));

    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

export default compareCommand;
