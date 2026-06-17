import { Command } from 'commander';
import chalk from 'chalk';
import { getAllFonts, FONT_CATEGORIES, getCategoryStats, getFontPaths } from '../fontScanner.js';
import { printBanner, renderFontRow, renderStats, renderHeader, printInfo, printSuccess } from '../renderer.js';

const listCommand = new Command('list');

listCommand
  .description('枚举所有系统已安装字体，自动区分字体类型')
  .option('-c, --category <type>', '按分类过滤显示: serif/sans/mono/hand/display/symbol/unknown')
  .option('-l, --limit <number>', '限制显示数量', parseInt)
  .option('-s, --search <keyword>', '按名称关键词搜索')
  .option('--no-progress', '隐藏进度条')
  .option('-p, --paths', '显示系统字体路径')
  .option('--stats-only', '仅显示统计信息')
  .action(async (options) => {
    try {
      printBanner();

      if (options.paths) {
        const paths = getFontPaths();
        console.log(renderHeader('系统字体路径', 2));
        paths.forEach((p, i) => {
          console.log(chalk.green(`  ${i + 1}.`) + chalk.white(` ${p}`));
        });
        if (paths.length === 0) {
          console.log(chalk.yellow('  未检测到有效字体路径'));
        }
        return;
      }

      console.log(chalk.cyan('\n🔍 正在扫描系统字体...\n'));

      const fonts = await getAllFonts(options.progress !== false);

      let filteredFonts = fonts;
      let filterApplied = false;

      if (options.category) {
        filterApplied = true;
        const categoryMap = {
          'serif': FONT_CATEGORIES.SERIF,
          'sans': FONT_CATEGORIES.SANS_SERIF,
          'mono': FONT_CATEGORIES.MONOSPACE,
          'hand': FONT_CATEGORIES.HANDWRITING,
          'display': FONT_CATEGORIES.DISPLAY,
          'symbol': FONT_CATEGORIES.SYMBOL,
          'unknown': FONT_CATEGORIES.UNKNOWN
        };
        const targetCategory = categoryMap[options.category.toLowerCase()];
        if (targetCategory) {
          filteredFonts = filteredFonts.filter(f => f.category === targetCategory);
          printInfo(`已按分类筛选: ${targetCategory}`);
        } else {
          console.log(chalk.yellow(`⚠️  未知分类: ${options.category}，忽略此筛选条件`));
        }
      }

      if (options.search) {
        filterApplied = true;
        const keyword = options.search.toLowerCase();
        filteredFonts = filteredFonts.filter(f =>
          f.name.toLowerCase().includes(keyword) ||
          f.family.toLowerCase().includes(keyword)
        );
        printInfo(`已按关键词筛选: "${options.search}"`);
      }

      if (options.limit && options.limit > 0) {
        const beforeCount = filteredFonts.length;
        filteredFonts = filteredFonts.slice(0, options.limit);
        printInfo(`限制显示前 ${options.limit} 款字体 (共 ${beforeCount} 款符合条件)`);
      }

      const stats = getCategoryStats(fonts);

      if (options.statsOnly) {
        console.log(renderStats(stats, fonts.length));
        return;
      }

      console.log(renderHeader(filterApplied ? '筛选后的字体列表' : '系统字体列表'));

      if (filteredFonts.length === 0) {
        console.log(chalk.yellow('\n⚠️  没有找到匹配的字体，请尝试调整筛选条件。\n'));
        console.log(renderStats(stats, fonts.length));
        return;
      }

      const displayFonts = filteredFonts;
      const categoryGroups = {};

      for (const font of displayFonts) {
        if (!categoryGroups[font.category]) {
          categoryGroups[font.category] = [];
        }
        categoryGroups[font.category].push(font);
      }

      for (const category of Object.values(FONT_CATEGORIES)) {
        const group = categoryGroups[category];
        if (group && group.length > 0) {
          console.log(chalk.bold(`\n${group[0] ? getCategoryIconEmoji(category) : ''} ${category} (${group.length} 款)`));
          console.log(chalk.gray('─'.repeat(70)));
          group.forEach((font, idx) => {
            console.log(renderFontRow(font, idx));
          });
        }
      }

      console.log(renderStats(stats, fonts.length));

      if (filterApplied) {
        printSuccess(`筛选完成: 共 ${fonts.length} 款字体，匹配 ${filteredFonts.length} 款`);
      } else {
        printSuccess(`扫描完成: 共发现 ${fonts.length} 款系统字体`);
      }

    } catch (error) {
      console.error(chalk.red(`❌ 错误: ${error.message}`));
      process.exit(1);
    }
  });

function getCategoryIconEmoji(category) {
  const icons = {
    [FONT_CATEGORIES.SERIF]: '🔤',
    [FONT_CATEGORIES.SANS_SERIF]: '🅰️',
    [FONT_CATEGORIES.MONOSPACE]: '⌨️',
    [FONT_CATEGORIES.HANDWRITING]: '✍️',
    [FONT_CATEGORIES.DISPLAY]: '🎨',
    [FONT_CATEGORIES.SYMBOL]: '✨',
    [FONT_CATEGORIES.UNKNOWN]: '❓'
  };
  return icons[category] || '❓';
}

export default listCommand;
