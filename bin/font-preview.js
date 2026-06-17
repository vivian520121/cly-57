#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import listCommand from '../src/commands/list.js';
import previewCommand from '../src/commands/preview.js';
import filterCommand from '../src/commands/filter.js';
import exportCommand from '../src/commands/export.js';
import compareCommand from '../src/commands/compare.js';

const program = new Command();

program
  .name('font-preview')
  .description(chalk.cyan('本地系统字体命令行预览工具 - 安全、离线、零上传'))
  .version('1.0.0', '-v, --version', '输出版本号')
  .helpOption('-h, --help', '显示帮助信息');

program
  .addCommand(listCommand)
  .addCommand(previewCommand)
  .addCommand(filterCommand)
  .addCommand(exportCommand)
  .addCommand(compareCommand);

program.addHelpText('after', `

${chalk.yellow('示例:')}
  ${chalk.green('$')} font-preview list                    枚举所有系统字体
  ${chalk.green('$')} font-preview preview "Hello世界"     预览自定义文本
  ${chalk.green('$')} font-preview filter -k sans           筛选无衬线字体
  ${chalk.green('$')} font-preview export -o fonts.json     导出字体清单
  ${chalk.green('$')} font-preview compare Arial "微软雅黑"  对比两款字体

${chalk.magenta('注意:')} 本工具仅读取本地系统字体文件，${chalk.bold.red('不会上传任何数据')}。
`);

program.parse();
