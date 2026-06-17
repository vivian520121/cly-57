import fontList from 'font-list';
import fs from 'fs';
import path from 'path';
import os from 'os';
import cliProgress from 'cli-progress';

export const FONT_CATEGORIES = {
  SERIF: '衬线字体',
  SANS_SERIF: '无衬线字体',
  MONOSPACE: '等宽字体',
  HANDWRITING: '手写字体',
  DISPLAY: '展示字体',
  SYMBOL: '符号字体',
  UNKNOWN: '未分类'
};

const SERIF_KEYWORDS = [
  'serif', 'times', 'roman', 'garamond', 'georgia', 'baskerville',
  'bodoni', 'didot', '衬线', '宋', '明', '楷', '仿宋', '书宋', '报宋'
];

const SANS_SERIF_KEYWORDS = [
  'sans', 'sans-serif', 'helvetica', 'arial', 'verdana', 'tahoma',
  'trebuchet', 'calibri', 'gotham', 'futura', 'din', 'inter',
  'roboto', 'open sans', 'montserrat', 'lato', 'poppins', 'source sans',
  '黑体', '黑', '雅黑', '圆', '等线', '兰亭', '平方', '旗黑', '少女'
];

const MONOSPACE_KEYWORDS = [
  'mono', 'monospace', 'courier', 'consolas', 'menlo', 'monaco',
  'source code', 'fira code', 'hack', 'jetbrains mono', 'cascadia',
  'ibm plex mono', 'inconsolata', 'ubuntu mono', 'droid sans mono',
  '等宽', 'fixed', 'terminal', 'typewriter'
];

const HANDWRITING_KEYWORDS = [
  'script', 'handwriting', 'cursive', 'brush', 'calligraphy',
  'hand', 'signature', 'autograph', 'brush script', 'palace script',
  '手写', '行书', '行楷', '行草', '草书', '狂草', '硬笔', '钢笔',
  '毛笔', '书法', '手写体', '硬笔行书', '硬笔楷书'
];

const DISPLAY_KEYWORDS = [
  'display', 'headline', 'title', 'poster', 'stencil', 'blackletter',
  'gothic', 'fraktur', 'uncial', '展示', '标题', '海报', '美术', '艺术'
];

const SYMBOL_KEYWORDS = [
  'symbol', 'icon', 'dingbats', 'wingdings', 'webdings', 'zapf dingbats',
  'material icons', 'font awesome', 'emoji', '符号', '图标', '象形', '图案'
];

export function classifyFont(fontName) {
  const name = fontName.toLowerCase();

  for (const keyword of MONOSPACE_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.MONOSPACE;
    }
  }

  for (const keyword of HANDWRITING_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.HANDWRITING;
    }
  }

  for (const keyword of SYMBOL_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.SYMBOL;
    }
  }

  for (const keyword of DISPLAY_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.DISPLAY;
    }
  }

  for (const keyword of SANS_SERIF_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.SANS_SERIF;
    }
  }

  for (const keyword of SERIF_KEYWORDS) {
    if (name.includes(keyword.toLowerCase())) {
      return FONT_CATEGORIES.SERIF;
    }
  }

  return FONT_CATEGORIES.UNKNOWN;
}

export function getFontPaths() {
  const platform = os.platform();
  const paths = [];
  const homeDir = os.homedir();

  if (platform === 'win32') {
    const systemRoot = process.env.WINDIR || 'C:\\Windows';
    paths.push(path.join(systemRoot, 'Fonts'));
    paths.push(path.join(homeDir, 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts'));
    paths.push(path.join(homeDir, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Fonts'));
  } else if (platform === 'darwin') {
    paths.push('/System/Library/Fonts');
    paths.push('/Library/Fonts');
    paths.push(path.join(homeDir, 'Library', 'Fonts'));
    paths.push('/System/Library/AssetsV2/com_apple_MobileAsset_Font7');
  } else {
    paths.push('/usr/share/fonts');
    paths.push('/usr/local/share/fonts');
    paths.push(path.join(homeDir, '.fonts'));
    paths.push(path.join(homeDir, '.local', 'share', 'fonts'));
    paths.push('/usr/share/X11/fonts');
  }

  return paths.filter(p => fs.existsSync(p));
}

export function scanFontDirectory(dirPath) {
  const fontFiles = [];
  const fontExtensions = ['.ttf', '.otf', '.woff', '.woff2', '.ttc', '.dfont'];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true, recursive: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (fontExtensions.includes(ext)) {
          fontFiles.push({
            name: entry.name,
            path: path.join(entry.parentPath || dirPath, entry.name),
            ext: ext
          });
        }
      }
    }
  } catch (err) {
    // 忽略读取错误
  }

  return fontFiles;
}

export async function getAllFonts(showProgress = true) {
  let progressBar = null;

  try {
    const systemFonts = await fontList.getFonts({ disableQuoting: true });

    if (showProgress) {
      progressBar = new cliProgress.SingleBar({
        format: '{bar} {percentage}% | {value}/{total} 字体 | {eta_formatted} 剩余',
        barCompleteChar: '\u2588',
        barIncompleteChar: '\u2591',
        hideCursor: true,
        stopOnComplete: true,
        clearOnComplete: false
      });
      progressBar.start(systemFonts.length, 0);
    }

    const fonts = [];
    const processedNames = new Set();

    for (let i = 0; i < systemFonts.length; i++) {
      const rawName = systemFonts[i];
      const fontName = rawName.replace(/"/g, '').trim();

      if (!fontName || processedNames.has(fontName)) {
        if (progressBar) progressBar.increment();
        continue;
      }

      processedNames.add(fontName);

      const category = classifyFont(fontName);

      fonts.push({
        name: fontName,
        family: extractFontFamily(fontName),
        style: extractFontStyle(fontName),
        category: category,
        isBold: isBoldFont(fontName),
        isItalic: isItalicFont(fontName)
      });

      if (progressBar) progressBar.increment();
    }

    if (progressBar) {
      progressBar.stop();
    }

    fonts.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

    return fonts;

  } catch (error) {
    if (progressBar) {
      progressBar.stop();
    }
    throw new Error(`字体扫描失败: ${error.message}`);
  }
}

export function extractFontFamily(fontName) {
  const stylePatterns = [
    /\s*(bold|italic|oblique|regular|normal|light|medium|thin|black|heavy|extra|ultra|semi|condensed|extended|compressed|narrow|wide|book|demi|roman)\b.*$/i,
    /\s*[-_](Bold|Italic|Regular|Light|Medium|Thin|Black|Heavy|ExtraBold|UltraLight|SemiBold|Condensed|Extended).*$/
  ];

  let family = fontName;
  for (const pattern of stylePatterns) {
    family = family.replace(pattern, '');
  }

  return family.trim();
}

export function extractFontStyle(fontName) {
  const styles = [];
  const name = fontName.toLowerCase();

  const styleKeywords = {
    'thin': '细体',
    'extra light': '特细',
    'extralight': '特细',
    'ultra light': '超细',
    'ultralight': '超细',
    'light': '细体',
    'book': '常规',
    'regular': '常规',
    'normal': '常规',
    'roman': '罗马体',
    'medium': '中等',
    'semi bold': '半粗',
    'semibold': '半粗',
    'demi bold': '中粗',
    'demibold': '中粗',
    'bold': '粗体',
    'extra bold': '特粗',
    'extrabold': '特粗',
    'ultra bold': '超粗',
    'ultrabold': '超粗',
    'heavy': '粗重',
    'black': '黑体',
    'condensed': '压缩',
    'compressed': '紧缩',
    'narrow': '窄体',
    'extended': '扩展',
    'wide': '宽体',
    'italic': '斜体',
    'oblique': '倾斜'
  };

  for (const [keyword, label] of Object.entries(styleKeywords)) {
    if (name.includes(keyword)) {
      if (!styles.includes(label)) {
        styles.push(label);
      }
    }
  }

  return styles.length > 0 ? styles.join(' / ') : '常规';
}

export function isBoldFont(fontName) {
  const name = fontName.toLowerCase();
  return /bold|black|heavy|extra.*bold|ultra.*bold|semi.*bold|demi.*bold/.test(name);
}

export function isItalicFont(fontName) {
  const name = fontName.toLowerCase();
  return /italic|oblique/.test(name);
}

export function getCategoryStats(fonts) {
  const stats = {};
  for (const category of Object.values(FONT_CATEGORIES)) {
    stats[category] = 0;
  }
  for (const font of fonts) {
    stats[font.category] = (stats[font.category] || 0) + 1;
  }
  return stats;
}
