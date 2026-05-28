#!/usr/bin/env node
/**
 * 大纲 JSON 验证器
 * 用法: node validate-outline.js <outline.json>
 *
 * 验证大纲文件是否符合 video-styles/outline-schema.json 定义的结构。
 * 不依赖任何第三方 npm 包，纯 Node.js 实现。
 */
const fs = require('fs');
const path = require('path');

// ===== 简易 schema validator =====
function validate(data, schema, pathPrefix) {
  const errors = [];
  const p = pathPrefix || '$';

  if (schema.const !== undefined && data !== schema.const) {
    errors.push(p + ': expected ' + JSON.stringify(schema.const) + ', got ' + JSON.stringify(data));
  }

  if (schema.type === 'object' && typeof data === 'object' && data !== null && !Array.isArray(data)) {
    // required
    if (schema.required) {
      for (const key of schema.required) {
        if (!(key in data)) errors.push(p + ': missing required field "' + key + '"');
      }
    }
    // properties
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in data) {
          errors.push(...validate(data[key], propSchema, p + '.' + key));
        }
      }
    }
  } else if (schema.type === 'array' && Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(p + ': array has ' + data.length + ' items, min ' + schema.minItems);
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(p + ': array has ' + data.length + ' items, max ' + schema.maxItems);
    }
    if (schema.items) {
      const itemSchemas = Array.isArray(schema.items) ? schema.items : [schema.items];
      data.forEach((item, i) => {
        let matched = false;
        for (const is of itemSchemas) {
          const sub = validate(item, is, p + '[' + i + ']');
          if (sub.length === 0) { matched = true; break; }
        }
        if (!matched && itemSchemas.length > 0) {
          // For oneOf, check each and keep shortest error
          let best = null;
          for (const is of itemSchemas) {
            const sub = validate(item, is, p + '[' + i + ']');
            if (!best || sub.length < best.length) best = sub;
          }
          if (best && best.length > 0) errors.push(...best);
        }
      });
    }
  } else if (schema.type === 'string' && typeof data === 'string') {
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push(p + ': string length ' + data.length + ' exceeds max ' + schema.maxLength);
    }
  } else if (schema.type === 'number' && typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(p + ': value ' + data + ' < min ' + schema.minimum);
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(p + ': value ' + data + ' > max ' + schema.maximum);
    }
  } else if (schema.enum !== undefined) {
    if (!schema.enum.includes(data)) {
      errors.push(p + ': "' + data + '" not in [' + schema.enum.join(', ') + ']');
    }
  }

  return errors;
}

// ===== 额外业务校验 =====
function businessRules(data, warnings) {
  const totalDur = (data.segments || []).reduce((s, seg) => s + (seg.duration || 0), 0);
  if (totalDur < 20) warnings.push('总时长 ' + totalDur + 's 偏短，建议 30-90s');
  if (totalDur > 120) warnings.push('总时长 ' + totalDur + 's 偏长，超过 120s 观众易流失');

  const types = (data.segments || []).map(s => s.type);
  if (!types.includes('cover')) warnings.push('缺少 cover（封面）段落');
  if (!types.includes('closing')) warnings.push('缺少 closing（结尾）段落');

  // 检查每段 narration 长度是否匹配 duration
  data.segments?.forEach((seg, i) => {
    const idealChars = Math.round((seg.duration || 5) * 4);
    const actualChars = (seg.narration || '').length;
    if (actualChars > idealChars * 1.5) {
      warnings.push('seg[' + i + '] (' + seg.type + '): 配音 ' + actualChars + '字偏长，建议 ' + idealChars + '字以内（' + seg.duration + 's × 4字/s）');
    }
    if (actualChars < idealChars * 0.4) {
      warnings.push('seg[' + i + '] (' + seg.type + '): 配音 ' + actualChars + '字偏短，空白可能较多');
    }
  });
}

// ===== MAIN =====
const filePath = process.argv[2];
if (!filePath) {
  console.log('Usage: node validate-outline.js <outline.json>');
  process.exit(1);
}

const schemaPath = path.join(__dirname, 'video-styles', 'outline-schema.json');
if (!fs.existsSync(schemaPath)) {
  console.error('Schema not found:', schemaPath);
  process.exit(1);
}

let schema, data;
try { schema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8')); }
catch (e) { console.error('Invalid schema:', e.message); process.exit(1); }

try { data = JSON.parse(fs.readFileSync(filePath, 'utf-8')); }
catch (e) { console.error('Invalid JSON:', e.message); process.exit(1); }

const errors = validate(data, schema);
const warnings = [];
businessRules(data, warnings);

if (errors.length === 0 && warnings.length === 0) {
  console.log('✅ 大纲格式正确');
  const dur = data.segments.reduce((s, seg) => s + (seg.duration || 0), 0);
  console.log('   标题:', data.title);
  console.log('   段落:', data.segments.length, '| 总时长:', dur + 's');
  process.exit(0);
}

if (errors.length > 0) {
  console.log('❌ 格式错误 (' + errors.length + '):');
  errors.forEach(e => console.log('   ' + e));
}
if (warnings.length > 0) {
  console.log('⚠️  建议 (' + warnings.length + '):');
  warnings.forEach(w => console.log('   ' + w));
}

process.exit(errors.length > 0 ? 1 : 0);
