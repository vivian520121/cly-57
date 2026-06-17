import { Command } from 'commander';
import chalk from 'chalk';
import { getAllFonts, FONT_CATEGORIES } from '../fontScanner.js';
import { printBanner, renderFontSample, renderHeader, printInfo, printSuccess, printError, getCategoryColor, getCategoryIcon } from '../renderer.js';

const previewCommand = new Command('preview');

previewCommand
  .description('预览字体效果，支持自定义测试文本和多字号显示')
  .argument('[text]', '测试文本内容', 'Hello 世界! 123 The quick brown fox jumps over the lazy dog. 你好世界！')
  .option('-f, --font <name>', '指定字体名称进行预览（支持模糊匹配）')
  .option('-n, --number <count>', '随机预览字体数量', parseInt, 10)
  .option('-c, --category <type>', '按分类筛选: serif/sans/mono/hand/display/symbol')
  .option('-r, --random', '随机选择字体预览')
  .option('-a, --all', '预览所有字体（可能输出很长）')
  .option('--no-color', '禁用彩色输出')
  .option('--no-progress', '隐藏进度条')
  .action(async (text, options) => {
    try {
      printBanner();

      console.log(renderHeader('字体预览模式'));
      console.log(chalk.cyan(`\n📝 测试文本: ${chalk.white.bold(text)}\n`));

      console.log(chalk.cyan('🔍 正在扫描系统字体...\n'));
      const fonts = await getAllFonts(options.progress !== false);

      let targetFonts = [];

      if (options.font) {
        const keyword = options.font.toLowerCase();
        targetFonts = fonts.filter(f =>
          f.name.toLowerCase().includes(keyword) ||
          f.family.toLowerCase().includes(keyword)
        );

        if (targetFonts.length === 0) {
          printError(`未找到匹配的字体: "${options.font}"`);
          console.log(chalk.yellow('\n💡 提示: 使用 "list" 命令查看所有可用字体名称'));
          process.exit(1);
        }

        printInfo(`找到 ${targetFonts.length} 款匹配字体: "${options.font}"`);
      } else if (options.category) {
        const categoryMap = {
          'serif': FONT_CATEGORIES.SERIF,
          'sans': FONT_CATEGORIES.SANS_SERIF,
          'mono': FONT_CATEGORIES.MONOSPACE,
          'hand': FONT_CATEGORIES.HANDWRITING,
          'display': FONT_CATEGORIES.DISPLAY,
          'symbol': FONT_CATEGORIES.SYMBOL
        };
        const targetCategory = categoryMap[options.category.toLowerCase()];
        if (targetCategory) {
          targetFonts = fonts.filter(f => f.category === targetCategory);
          printInfo(`按分类筛选: ${targetCategory} (${targetFonts.length} 款)`);
        }
      }

      if (targetFonts.length === 0) {
        targetFonts = [...fonts];
      }

      if (options.random) {
        targetFonts = shuffleArray(targetFonts);
        printInfo('已随机排序字体');
      }

      if (!options.all && !options.font) {
        const count = Math.min(options.number, targetFonts.length);
        targetFonts = targetFonts.slice(0, count);
        printInfo(`显示前 ${count} 款字体 (使用 -a 预览全部)`);
      }

      console.log(chalk.gray('\n' + '═'.repeat(90)));
      const headerLine =
        chalk.magenta('字号'.padEnd(6)) + chalk.gray('│') +
        chalk.cyan('字体名称'.padEnd(35)) + chalk.gray('│') +
        chalk.white('预览效果');
      console.log(headerLine);
      console.log(chalk.gray('─'.repeat(90)));

      for (let i = 0; i < targetFonts.length; i++) {
        const font = targetFonts[i];
        const color = getCategoryColor(font.category);
        const icon = getCategoryIcon(font.category);

        if (i > 0) {
          console.log(chalk.gray('─'.repeat(90)));
        }

        console.log(color.bold(`\n${icon} [${i + 1}/${targetFonts.length}] ${font.name}`) +
          chalk.gray(` (${font.style}) `) +
          color.inverse(` ${font.category} `));

        const samples = renderFontSample(font.name, text, { color: options.color !== false });
        samples.forEach(line => console.log(line));
      }

      console.log(chalk.gray('═'.repeat(90)));
      printSuccess(`预览完成: 共展示 ${targetFonts.length} 款字体`);
      console.log(chalk.yellow('\n💡 提示: 使用 -f "字体名" 指定字体，或 -c serif/sans/mono 按分类预览'));

    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default previewCommand;
