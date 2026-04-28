// 字段类型常量
export const FieldType = {
  Text: 1, // 多行文本
  Number: 2, // 数字
  SingleSelect: 3, // 单选
  MultiSelect: 4, // 多选
  DateTime: 5, // 日期
  Checkbox: 7, // 复选框
  User: 11, // 人员
  Phone: 13, // 电话
  Url: 15, // 超链接
  Attachment: 17, // 附件
  SingleLink: 18, // 单向关联
  Lookup: 19, // 查找引用
  Formula: 20, // 公式
  DuplexLink: 21, // 双向关联
  Location: 22, // 地理位置
  GroupChat: 23, // 群聊
  CreatedTime: 1001, // 创建时间
  ModifiedTime: 1002, // 修改时间
  CreatedUser: 1003, // 创建人
  ModifiedUser: 1004, // 修改人
  AutoNumber: 1005, // 自动编号
  Barcode: 99001, // 二维码
  Progress: 99002, // 进度条
  Currency: 99003, // 货币
  Rating: 99004, // 评分
  Email: 99005 // 邮箱
};

// 解析日期格式
const parseDateFormat = (date, format) => {
  if (!date || !format) return '';
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  return format
    .replace('yyyy', year)
    .replace('MM', month)
    .replace('dd', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
};

// 格式化时间值
const formatDateTimeValue = (value, field) => {
  if (!value) return '';
  
  try {
    // 获取日期格式配置，默认为 'yyyy/MM/dd HH:mm'
    let dateFormat = 'yyyy/MM/dd HH:mm';
    let displayTimeZone = false;
    if (field && field.property) {
      let property = field.property;
      // 如果 property 是字符串，尝试解析为 JSON
      if (typeof property === 'string') {
        try {
          property = JSON.parse(property);
        } catch (e) {
          // 解析失败，使用默认格式
        }
      }
      if (property && property.dateFormat) {
        dateFormat = property.dateFormat;
      }
      if (property && property.displayTimeZone === true) {
        displayTimeZone = true;
      }
    }
    
    // 检查value是否为时间戳（秒或毫秒）
    let timestamp = typeof value === 'number' ? value : new Date(value).getTime();
    
    // 处理秒级时间戳（小于 1e12 视为秒级）
    if (timestamp < 1e12 && timestamp > 0) {
      timestamp = timestamp * 1000;
    }
    
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) {
      return value.toString();
    }
    
    let result = parseDateFormat(date, dateFormat);
    
    // 如果需要显示时区，添加 GMT+8
    if (displayTimeZone) {
      result += '(GMT+8)';
    }
    
    return result;
  } catch (error) {
    // 如果格式化失败，返回原始值
    return value.toString();
  }
};

// 支持的字段类型
export const SupportedFieldTypes = [
  FieldType.Text,
  FieldType.Number,
  FieldType.SingleSelect,
  FieldType.MultiSelect,
  FieldType.DateTime,
  FieldType.Checkbox,
  FieldType.User,
  FieldType.Phone,
  FieldType.Url,
  FieldType.CreatedTime,
  FieldType.ModifiedTime,
  FieldType.CreatedUser,
  FieldType.ModifiedUser,
  FieldType.AutoNumber,
  FieldType.Currency,
  FieldType.Rating,
  FieldType.Email
];

// 字段类型处理函数
const fieldTypeHandlers = {
  // 文本字段
  [FieldType.Text]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 数字字段
  [FieldType.Number]: (value, field) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 单选字段
  [FieldType.SingleSelect]: (value, field) => {
    if (!value) return '';
    return value.text || value;
  },
  
  // 多选字段
  [FieldType.MultiSelect]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 日期字段
  [FieldType.DateTime]: (value, field) => {
    return formatDateTimeValue(value, field);
  },
  
  // 复选框字段
  [FieldType.Checkbox]: (value, field) => {
    return value ? '是' : '否';
  },
  
  // 人员字段
  [FieldType.User]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 电话字段
  [FieldType.Phone]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 超链接字段
  [FieldType.Url]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 创建时间字段
  [FieldType.CreatedTime]: (value, field) => {
    return formatDateTimeValue(value, field);
  },
  
  // 修改时间字段
  [FieldType.ModifiedTime]: (value, field) => {
    return formatDateTimeValue(value, field);
  },
  
  // 创建人字段
  [FieldType.CreatedUser]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 修改人字段
  [FieldType.ModifiedUser]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 自动编号字段
  [FieldType.AutoNumber]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value.value;
  },
  
  // 货币字段
  [FieldType.Currency]: (value, field) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 评分字段
  [FieldType.Rating]: (value, field) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 邮箱字段
  [FieldType.Email]: (value, field) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  }
};

// 处理字段值
export const processFieldValue = (fieldType, value, field) => {
  if (fieldTypeHandlers[fieldType]) {
    return fieldTypeHandlers[fieldType](value, field);
  }
  // 对于不支持的字段类型，直接显示
  if (!value) return '';
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return value.toString();
};

// 过滤支持的字段
export const filterSupportedFields = (fields) => {
  if (!Array.isArray(fields)) return [];
  return fields.filter(field => 
    field && field.type && SupportedFieldTypes.includes(field.type)
  );
};