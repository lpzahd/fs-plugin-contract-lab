import { FieldType } from './tableConfig'

// 字段组件类型定义
const fieldComponentTypes = {
  fieldText: {
    name: '文本字段',
    defaultProps: {
      type: 'fieldText',
      width: 200,
      height: 100,
      content: '',
      fontSize: 14,
      fontWeight: 'normal',
      textAlign: 'left',
      boundField: null
    }
  },
  fieldImage: {
    name: '图片字段',
    defaultProps: {
      type: 'fieldImage',
      width: 150,
      height: 150,
      boundField: null
    }
  }
}

// 根据字段类型获取对应的字段组件类型
export const getFieldComponentType = (fieldType) => {
  if (fieldType === FieldType.Attachment) {
    return 'fieldImage'
  }
  return 'fieldText'
}

// 获取字段组件默认属性
export const getFieldComponentDefaultProps = (type) => {
  return fieldComponentTypes[type]?.defaultProps || {}
}

// 检查字段组件类型是否存在
export const isValidFieldComponentType = (type) => {
  return !!fieldComponentTypes[type]
}

export default fieldComponentTypes
