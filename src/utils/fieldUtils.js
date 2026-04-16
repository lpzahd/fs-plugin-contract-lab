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
  [FieldType.Text]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 数字字段
  [FieldType.Number]: (value) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 单选字段
  [FieldType.SingleSelect]: (value) => {
    if (!value) return '';
    return value.text || value;
  },
  
  // 多选字段
  [FieldType.MultiSelect]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 日期字段
  [FieldType.DateTime]: (value) => {
    if (!value) return '';
    try {
      // 检查value是否为时间戳
      const timestamp = typeof value === 'number' ? value : new Date(value).getTime();
      const date = new Date(timestamp);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}/${month}/${day} ${hours}:${minutes}`;
    } catch (error) {
      // 如果格式化失败，返回原始值
      return value.toString();
    }
  },
  
  // 复选框字段
  [FieldType.Checkbox]: (value) => {
    return value ? '是' : '否';
  },
  
  // 人员字段
  [FieldType.User]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 电话字段
  [FieldType.Phone]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 超链接字段
  [FieldType.Url]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  },
  
  // 创建时间字段
  [FieldType.CreatedTime]: (value) => {
    if (!value) return '';
    try {
      // 检查value是否为时间戳
      const timestamp = typeof value === 'number' ? value : new Date(value).getTime();
      const date = new Date(timestamp);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}/${month}/${day} ${hours}:${minutes}`;
    } catch (error) {
      // 如果格式化失败，返回原始值
      return value.toString();
    }
  },
  
  // 修改时间字段
  [FieldType.ModifiedTime]: (value) => {
    if (!value) return '';
    try {
      // 检查value是否为时间戳
      const timestamp = typeof value === 'number' ? value : new Date(value).getTime();
      const date = new Date(timestamp);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}/${month}/${day} ${hours}:${minutes}`;
    } catch (error) {
      // 如果格式化失败，返回原始值
      return value.toString();
    }
  },
  
  // 创建人字段
  [FieldType.CreatedUser]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 修改人字段
  [FieldType.ModifiedUser]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.name || item).join(', ');
    }
    return value;
  },
  
  // 自动编号字段
  [FieldType.AutoNumber]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value.value;
  },
  
  // 货币字段
  [FieldType.Currency]: (value) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 评分字段
  [FieldType.Rating]: (value) => {
    if (value === null || value === undefined) return '';
    return value.toString();
  },
  
  // 邮箱字段
  [FieldType.Email]: (value) => {
    if (!value) return '';
    if (Array.isArray(value)) {
      return value.map(item => item.text || item).join(', ');
    }
    return value;
  }
};

// 处理字段值
export const processFieldValue = (fieldType, value) => {
  if (fieldTypeHandlers[fieldType]) {
    return fieldTypeHandlers[fieldType](value);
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