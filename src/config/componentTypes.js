// 组件类型定义
const componentTypes = {
  text: {
    name: '文本',
    defaultProps: {
      type: 'text',
      width: 200,
      height: 52,
      content: '请输入文本',
      fontSize: 14,
      fontWeight: 'normal',
      textAlign: 'left'
    },
    icon: 'Document'
  },
  image: {
    name: '图片',
    defaultProps: {
      type: 'image',
      width: 150,
      height: 150,
      src: '',
      recordId: null
    },
    icon: 'Picture'
  },
  fieldTextContainer: {
    name: '字段文本',
    defaultProps: {
      type: 'fieldTextContainer',
      width: 400,
      height: 150,
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: []
          }
        ]
      },
      fontSize: 14,
      fontWeight: 'normal',
      textAlign: 'left'
    },
    icon: 'Document'
  },
  divider: {
    name: '分割线',
    defaultProps: {
      type: 'divider',
      width: 700,
      height: 1,
      color: '#000000',
      dashed: false,
      dashedWidth: 2
    },
    icon: 'Minus'
  },
  tableContainer: {
    name: '表格',
    defaultProps: {
      type: 'tableContainer',
      width: 600,
      height: 180,
      content: null,
      fontSize: 14,
      fontWeight: 'normal',
      textAlign: 'left'
    },
    icon: 'Table'
  }
}

// 获取所有组件类型
export const getAllComponentTypes = () => {
  return Object.keys(componentTypes).map(key => ({
    type: key,
    name: componentTypes[key].name,
    icon: componentTypes[key].icon
  }))
}

// 获取组件默认属性
export const getComponentDefaultProps = (type) => {
  return componentTypes[type]?.defaultProps || {}
}

// 检查组件类型是否存在
export const isValidComponentType = (type) => {
  return !!componentTypes[type]
}

export default componentTypes
