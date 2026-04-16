// 定义字段类型常量
export const FieldType = {
  Text: 1,
  Number: 2,
  SingleSelect: 3,
  DateTime: 5,
  Phone: 13,
  Url: 15,
  Attachment: 17,
  SingleLink: 18,
  CreatedTime: 1001,
  ModifiedTime: 1002,
  CreatedUser: 1003,
  ModifiedUser: 1004,
  AutoNumber: 1005,
  Currency: 99003
};

// 定义表名常量
export const TableNames = {
  TEMPLATE: '数据表_合同模板',
  IMAGE_ATTACHMENT: '数据表_图片附件'
};

// 定义表字段配置
export const TableConfigs = {
  [TableNames.TEMPLATE]: {
    name: TableNames.TEMPLATE,
    fields: [
      { name: '模板ID', type: FieldType.Text },
      { name: '模板名称', type: FieldType.Text },
      { name: '模板表ID', type: FieldType.Text },
      { name: '模板数据', type: FieldType.Text },
      { 
        name: '创建时间', 
        type: FieldType.CreatedTime, 
        property: { 
          displayTimeZone: false, 
          dateFormat: 'yyyy/MM/dd HH:mm' 
        } 
      },
      { 
        name: '更新时间', 
        type: FieldType.ModifiedTime, 
        property: { 
          displayTimeZone: false, 
          dateFormat: 'yyyy/MM/dd HH:mm' 
        } 
      }
    ]
  },
  [TableNames.IMAGE_ATTACHMENT]: {
    name: TableNames.IMAGE_ATTACHMENT,
    fields: [
      { name: '图片ID', type: FieldType.Text },
      { name: '图片', type: FieldType.Attachment },
      { 
        name: '创建时间', 
        type: FieldType.CreatedTime, 
        property: { 
          displayTimeZone: false, 
          dateFormat: 'yyyy/MM/dd HH:mm' 
        } 
      },
      { 
        name: '更新时间', 
        type: FieldType.ModifiedTime, 
        property: { 
          displayTimeZone: false, 
          dateFormat: 'yyyy/MM/dd HH:mm' 
        } 
      }
    ]
  }
};

// 获取表配置
export function getTableConfig(tableName) {
  return TableConfigs[tableName];
}

// 获取所有需要检查的表名
export function getRequiredTableNames() {
  return Object.values(TableNames);
}