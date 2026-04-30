<template>
  <div class="template-designer">
    <div class="designer-toolbar">
      <div class="toolbar-left">
        <el-input v-model="templateName" placeholder="请输入模板名称" style="width: 200px; margin-right: 10px;" :disabled="isPreviewMode" />
        <el-select
          v-model="selectedTableId"
          placeholder="选择表"
          style="width: 200px"
          :loading="tableLoading"
          @change="loadFields"
          :disabled="isPreviewMode"
        >
          <el-option
            v-for="table in tables"
            :key="table.id"
            :label="table.name"
            :value="table.id"
          />
        </el-select>
      </div>
      <div class="toolbar-right">
        <el-switch v-model="isPreviewMode" active-text="预览模式" inactive-text="编辑模式" style="margin-right: 20px;" />
        <el-slider v-model="scale" :min="0.3" :max="1.5" :step="0.1" @change="handleScaleChange" show-input style="width: 250px; margin-left: 0px;" :disabled="isPreviewMode" />
      </div>
    </div>

    <div class="designer-content-wrapper">
      <div class="sidebar-collapse-btn sidebar-collapse-btn-left" :class="{ 'is-collapsed': leftPanelCollapsed }" @click="leftPanelCollapsed = !leftPanelCollapsed" title="折叠组件库" v-show="!isPreviewMode">
        <el-icon class="collapse-icon"><CaretLeft /></el-icon>
      </div>
      <div class="designer-main" :class="{ 'is-preview-mode': isPreviewMode }">
        <div class="component-panel" :class="{ 'panel-collapsed': leftPanelCollapsed }" v-show="!isPreviewMode">
          <div class="panel-content">
          <h4>组件库</h4>
          <div class="component-list">
            <div 
              v-for="componentType in componentTypes" 
              :key="componentType.type"
              class="component-item" 
              draggable="true" 
              @dragstart="startDragComponent(componentType.type, $event)"
            >
              <div class="component-icon">
                <el-icon><component :is="iconMap[componentType.icon]" /></el-icon>
              </div>
              <div class="component-name">{{ componentType.name }}</div>
            </div>
          </div>

          <h4>字段库</h4>
          <div class="field-list">
            <div 
              v-for="field in availableFields" 
              :key="field.id" 
              class="field-item"
              draggable="true"
              @dragstart="startDragField(field, $event)"
            >
              <el-icon><DataAnalysis /></el-icon>
              <span>{{ field.name }}</span>
            </div>
          </div>
          </div>
        </div>

        <div class="template-canvas-container">
          <div class="collapse-bar">
            <div class="page-tabs-container">
              <div style="flex: 1; overflow: hidden;">
                <el-tabs
                  v-model="currentPageIndex"
                  type="card"
                  class="demo-tabs"
                  closable
                  scrollable
                  @tab-remove="deletePage"
                  @tab-click="handleTabClick"
                >
                  <el-tab-pane
                    v-for="(page, index) in pages"
                    :key="page.id"
                    :label="`页面 ${index + 1}`"
                    :name="index"
                  />
                </el-tabs>
              </div>
              <el-button size="small" circle @click="addPage" style="margin-left: 10px; flex-shrink: 0;">
                <el-icon><Plus /></el-icon>
              </el-button>
            </div>
          </div>
          <TemplateCanvas
            ref="templateCanvasRef"
            v-model:components="currentPage.components"
            :scale="scale"
            :get-field-name="getFieldName"
            :editable="!isPreviewMode"
            @select="handleComponentSelect"
            @deselect="handleComponentDeselect"
            @drop="handleCanvasDrop"
            @field-node-click="handleFieldNodeClick"
          />
        </div>

        <div class="property-panel" :class="{ 'panel-collapsed': rightPanelCollapsed }" v-show="!isPreviewMode">
          <div class="panel-content">
          <!-- 字段节点属性 -->
          <div v-if="selectedFieldNode" class="property-content">
            <h4>字段属性</h4>
            <el-form label-position="top" label-width="100%" size="small">
              <el-form-item label="字段名称">
                <span>{{ selectedFieldNode.attrs.fieldName }}</span>
              </el-form-item>
              <el-form-item label="下划线">
                <el-switch 
                  v-model="selectedFieldNodeUnderline" 
                  @change="handleFieldNodeUnderlineChange"
                  active-text="开启"
                  inactive-text="关闭"
                />
              </el-form-item>
            </el-form>
          </div>
          <!-- 组件属性 -->
          <div v-else-if="selectedComponent" class="property-content">
            <h4>属性设置</h4>
            <el-form label-position="top" label-width="100%" size="small">
              <el-form-item label="组件类型">
                <span>{{ getComponentTypeName(selectedComponent.type) }}</span>
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'text' || selectedComponent.type === 'fieldText' || selectedComponent.type === 'fieldTextContainer'" label="字体大小">
                <el-input-number v-model="selectedComponent.fontSize" :min="8" :max="72" />
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'text' || selectedComponent.type === 'fieldText' || selectedComponent.type === 'fieldTextContainer'" label="字体粗细">
                <el-select v-model="selectedComponent.fontWeight" placeholder="选择字体粗细">
                  <el-option label="正常" value="normal" />
                  <el-option label="粗体" value="bold" />
                </el-select>
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'text' || selectedComponent.type === 'fieldText' || selectedComponent.type === 'fieldTextContainer'" label="对齐方式">
                <el-select v-model="selectedComponent.textAlign" placeholder="选择对齐方式">
                  <el-option label="左对齐" value="left" />
                  <el-option label="居中" value="center" />
                  <el-option label="右对齐" value="right" />
                </el-select>
              </el-form-item>
              <el-form-item v-if="selectedComponent.boundField" label="绑定字段">
                <span>{{ getFieldName(selectedComponent.boundField) }}</span>
                <el-button type="danger" @click="unbindField" style="margin-left: 8px; display: none;">
                  解除绑定
                </el-button>
              </el-form-item>
              <el-form-item label="宽度">
                <el-input-number v-model="selectedComponent.width" :min="selectedComponent.type === 'divider' ? 20 : 50" />
              </el-form-item>
              <el-form-item label="高度">
                <el-input-number v-model="selectedComponent.height" :min="selectedComponent.type === 'divider' ? 1 : 30" />
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'divider'" label="虚线">
                <el-switch v-model="selectedComponent.dashed" active-text="开启" inactive-text="关闭" />
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'divider'" label="虚线宽度">
                <el-input-number v-model="selectedComponent.dashedWidth" :min="1" :max="100" />
              </el-form-item>
              <el-form-item v-if="selectedComponent.type === 'divider'" label="颜色">
                <el-color-picker v-model="selectedComponent.color" show-alpha />
              </el-form-item>
            </el-form>
          </div>
          <div v-else class="property-empty">
            请选择一个组件或字段进行编辑
          </div>
          </div>
        </div>
      </div>
      <div class="sidebar-collapse-btn sidebar-collapse-btn-right" :class="{ 'is-collapsed': rightPanelCollapsed }" @click="rightPanelCollapsed = !rightPanelCollapsed" title="折叠属性面板" v-show="!isPreviewMode">
        <el-icon class="collapse-icon"><CaretRight /></el-icon>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, defineExpose, onMounted, watch } from 'vue'
import DraggableComponent from './DraggableComponent.vue'
import TemplateCanvas from './TemplateCanvas.vue'
import { Document, Picture, DataAnalysis, Plus, Close, Minus, Grid } from '@element-plus/icons-vue'
import { DEFAULT_TEMPLATE_NAME } from '../config/constants'
import { getAllComponentTypes, getComponentDefaultProps, isValidComponentType } from '../config/componentTypes'
import { getFieldComponentType, getFieldComponentDefaultProps, isValidFieldComponentType } from '../config/fieldComponentTypes'
import { bitable } from '@lark-base-open/js-sdk'
import { ElMessage, ElMessageBox } from 'element-plus'

const emit = defineEmits(['save'])

const templateName = ref(DEFAULT_TEMPLATE_NAME)
const templateCanvasRef = ref(null)
const selectedComponent = ref(null)
const selectedFieldNode = ref(null)
const selectedFieldNodeUnderline = ref(false)
const scale = ref(1)
const draggingData = ref(null)
const currentTemplateId = ref(null)
const isPreviewMode = ref(false)
const leftPanelCollapsed = ref(false)
const rightPanelCollapsed = ref(false)
const pages = ref([
  {
    id: Date.now().toString(),
    components: []
  }
])
const currentPageIndex = ref(0)

// 图标映射
const iconMap = {
  Document,
  Picture,
  Minus,
  Grid
}

// 组件类型名称映射
const getComponentTypeName = (type) => {
  const typeMap = {
    text: '文本框',
    image: '图片',
    divider: '分割线',
    fieldText: '文本字段',
    fieldImage: '图片字段',
    fieldTextContainer: '字段文本容器',
    tableContainer: '表格'
  }
  return typeMap[type] || type
}

// 获取所有组件类型
const componentTypes = computed(() => getAllComponentTypes())

// 获取当前页面
const currentPage = computed(() => {
  return pages.value[currentPageIndex.value] || { components: [] }
})

// 新增页面
const addPage = () => {
  const newPage = {
    id: Date.now().toString(),
    components: []
  }
  pages.value.push(newPage)
  currentPageIndex.value = pages.value.length - 1
  selectedComponent.value = null
}

// 处理标签点击事件
const handleTabClick = () => {
  selectedComponent.value = null
}

// 处理字段节点点击
const handleFieldNodeClick = (detail) => {
  selectedFieldNode.value = detail
  selectedFieldNodeUnderline.value = detail?.attrs?.underline || false
  selectedComponent.value = null
  console.log('点击字段节点:', detail)
}

// 处理字段节点下划线变化
const handleFieldNodeUnderlineChange = (value) => {
  selectedFieldNodeUnderline.value = value
  if (selectedFieldNode.value && selectedFieldNode.value.editor) {
    const { tr } = selectedFieldNode.value.editor.state
    const pos = selectedFieldNode.value.pos
    if (pos !== undefined && pos >= 0) {
      tr.setNodeAttribute(pos, 'underline', value)
      selectedFieldNode.value.editor.view.dispatch(tr)
      // 更新本地状态
      selectedFieldNode.value.attrs.underline = value
    }
  }
}

// 删除页面
const deletePage = (index) => {
  // 转换 index 为数字
  const pageIndex = parseInt(index)
  if (pages.value.length <= 1) {
    ElMessage.warning('至少需要保留一个页面')
    return
  }
  
  // 获取要删除的页面
  const pageToDelete = pages.value[pageIndex]
  // 检查是否是最后一个页面且没有组件
  const isLastPage = pageIndex === pages.value.length - 1
  const hasNoComponents = !pageToDelete.components || pageToDelete.components.length === 0
  
  // 如果是最后一个页面且没有组件，直接删除
  if (isLastPage && hasNoComponents) {
    pages.value.splice(pageIndex, 1)
    if (currentPageIndex.value >= pages.value.length) {
      currentPageIndex.value = pages.value.length - 1
    }
    selectedComponent.value = null
    ElMessage.success('页面删除成功')
    return
  }
  
  // 否则显示确认对话框
  ElMessageBox.confirm(
    `确定要删除页面 ${pageIndex + 1} 吗？页面上的所有组件都会被删除。`,
    '确认删除',
    {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }
  ).then(() => {
    pages.value.splice(pageIndex, 1)
    if (currentPageIndex.value >= pages.value.length) {
      currentPageIndex.value = pages.value.length - 1
    }
    selectedComponent.value = null
    ElMessage.success('页面删除成功')
  }).catch(() => {
    // 用户取消删除
  })
}



// 监听预览模式变化，处理画布滚动位置
watch(() => isPreviewMode.value, (newVal) => {
  const canvasContainer = document.querySelector('.template-canvas');
  if (!canvasContainer) return;
  
  if (newVal) {
    // 切换到预览模式时，保存当前滚动位置
    const scrollLeft = canvasContainer.scrollLeft;
    const scrollTop = canvasContainer.scrollTop;
    
    // 使用多次 requestAnimationFrame 确保 DOM 完全更新
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // 恢复滚动位置
        canvasContainer.scrollLeft = scrollLeft;
        canvasContainer.scrollTop = scrollTop;
      });
    });
  }
  // 切换回编辑模式时，不需要特殊处理，因为布局会自动恢复
})

// 监听面板折叠状态变化，更新画布大小
watch([leftPanelCollapsed, rightPanelCollapsed], () => {
  // 使用 setTimeout 确保 DOM 已经更新
  setTimeout(() => {
    if (templateCanvasRef.value) {
      templateCanvasRef.value.updateContainerWidth()
    }
  }, 350) // 等待过渡动画完成
}, { flush: 'post' })

// 表选择相关变量
const tables = ref([])
const selectedTableId = ref('')
const tableLoading = ref(false)

const A4_WIDTH = 794
const A4_HEIGHT = 1123

const availableFields = ref([])

const handleScaleChange = (newScale) => {
  scale.value = newScale
}

const startDragComponent = (type, event) => {
  // 移除 event.preventDefault()，允许默认的拖拽行为
  draggingData.value = {
    type: 'component',
    componentType: type
  }
  // 设置拖拽数据到TemplateCanvas组件
  if (templateCanvasRef.value) {
    templateCanvasRef.value.setDraggingData(draggingData.value)
  }
  // console.info('startDragComponent', event)
}

const startDragField = (field, event) => {
  // 设置拖拽数据
  const fieldData = {
    type: 'field',
    field: field
  }
  draggingData.value = fieldData
  // 设置拖拽数据到 event.dataTransfer
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(fieldData))
    event.dataTransfer.effectAllowed = 'move'
  }
  // 设置拖拽数据到TemplateCanvas组件
  if (templateCanvasRef.value) {
    templateCanvasRef.value.setDraggingData(draggingData.value)
  }
}

const handleCanvasDrop = ({ type, data, x, y }) => {
  if (type === 'component') {
    addComponent(data.componentType, x, y)
  } else if (type === 'field') {
    addFieldComponent(data.field, x, y)
  }
}

const handleComponentSelect = (component) => {
  selectedComponent.value = component
  selectedFieldNode.value = null
}

const handleComponentDeselect = () => {
  selectedComponent.value = null
}

const addComponent = (type, x, y) => {
  if (!isValidComponentType(type)) {
    ElMessage.error('无效的组件类型')
    return
  }
  
  if (type === 'tableContainer') {
    // 弹出对话框让用户输入行数和列数
    ElMessageBox.prompt(
      '请输入表格的行数和列数（格式：行数x列数）',
      '创建表格',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputValue: '3x3',
        inputValidator: (value) => {
          const match = value.match(/^(\d+)x(\d+)$/)
          if (!match) {
            return '请输入正确格式，如：3x3'
          }
          const rows = parseInt(match[1])
          const cols = parseInt(match[2])
          if (rows < 1 || rows > 20) {
            return '行数应在1-20之间'
          }
          if (cols < 1 || cols > 20) {
            return '列数应在1-20之间'
          }
          return true
        }
      }
    ).then(({ value }) => {
      const match = value.match(/^(\d+)x(\d+)$/)
      const rows = parseInt(match[1])
      const cols = parseInt(match[2])
      
      const defaultProps = getComponentDefaultProps(type)
      const width = defaultProps.width || 600
      
      // 根据行数动态计算高度：表头约32px，每行约28px，加上边距
      const rowHeight = 40
      const dy = 44
      const height = dy + rows * rowHeight
      
      // 生成表格内容
      const tableContent = generateTableContent(rows, cols)
      
      const newComponent = {
        id: Date.now().toString(),
        type: type,
        x: Math.max(0, Math.min(x, A4_WIDTH - width)),
        y: Math.max(0, Math.min(y, A4_HEIGHT - height)),
        ...defaultProps,
        width,
        height,
        content: tableContent
      }
      
      currentPage.value.components.push(newComponent)
      setTimeout(() => {
        selectedComponent.value = newComponent
      }, 0)
    }).catch(() => {
      // 用户取消
    })
  } else {
    const defaultProps = getComponentDefaultProps(type)
    const width = defaultProps.width || 200
    const height = defaultProps.height || 100
    
    const newComponent = {
      id: Date.now().toString(),
      type: type,
      x: Math.max(0, Math.min(x, A4_WIDTH - width)),
      y: Math.max(0, Math.min(y, A4_HEIGHT - height)),
      ...defaultProps
    }
    
    currentPage.value.components.push(newComponent)
    setTimeout(() => {
      selectedComponent.value = newComponent
    }, 0)
  }
}

// 生成表格内容
const generateTableContent = (rows, cols) => {
  const tableContent = {
    type: 'doc',
    content: [
      {
        type: 'table',
        content: []
      }
    ]
  }
  
  // 创建表头行
  const headerRow = {
    type: 'tableRow',
    content: []
  }
  for (let i = 0; i < cols; i++) {
    headerRow.content.push({
      type: 'tableHeader',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: ' ' }]
        }
      ]
    })
  }
  tableContent.content[0].content.push(headerRow)
  
  // 创建数据行
  for (let i = 0; i < rows - 1; i++) {
    const row = {
      type: 'tableRow',
      content: []
    }
    for (let j = 0; j < cols; j++) {
      row.content.push({
        type: 'tableCell',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: ' ' }]
          }
        ]
      })
    }
    tableContent.content[0].content.push(row)
  }
  
  return tableContent
}

const addFieldComponent = (field, x, y) => {
  const componentType = getFieldComponentType(field.type)
  
  if (!isValidFieldComponentType(componentType)) {
    ElMessage.error('无效的字段组件类型')
    return
  }
  
  const defaultProps = getFieldComponentDefaultProps(componentType)
  const width = defaultProps.width || 200
  const height = defaultProps.height || 40
  
  const newComponent = {
    id: Date.now().toString(),
    type: componentType,
    x: Math.max(0, Math.min(x, A4_WIDTH - width)),
    y: Math.max(0, Math.min(y, A4_HEIGHT - height)),
    ...defaultProps,
    content: componentType === 'fieldText' ? `{{${field.name}}}` : '',
    boundField: field.id
  }
  
  currentPage.value.components.push(newComponent)
  // 延迟设置选中组件，确保DOM已经更新
  setTimeout(() => {
    selectedComponent.value = newComponent
  }, 0)
}

const unbindField = () => {
  if (selectedComponent.value) {
    selectedComponent.value.boundField = null
    if (selectedComponent.value.type === 'fieldText') {
      selectedComponent.value.content = ''
    }
  }
}

const getFieldName = (fieldId) => {
  const field = availableFields.value.find(f => f.id === fieldId)
  return field ? field.name : ''
}

// 加载表列表
const loadTables = async () => {
  try {
    tableLoading.value = true
    const tableList = await bitable.base.getTableMetaList()
    if (Array.isArray(tableList)) {
      tables.value = tableList
    }
  } catch (error) {
    console.error('加载表列表失败:', error)
    ElMessage.error('加载表列表失败')
  } finally {
    tableLoading.value = false
  }
}

// 加载字段
const loadFields = async (tableId, skipCheck = false) => {
  if (!tableId) {
    availableFields.value = []
    return
  }
  
  // 检查画布上是否有绑定了字段的组件（跳过检查的情况）
  if (!skipCheck) {
    const hasBoundComponents = currentPage.value.components.some(component => component.boundField)
    
    if (hasBoundComponents) {
      try {
        // 弹窗确认
        await ElMessageBox.confirm(
          '切换表会清空画布上的字段组件，是否继续？',
          '确认切换',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
        
        // 清空画布上的字段组件
        // currentPage.components.value = currentPage.value.components.filter(component => !component.boundField)
        // 清空所有页的字段组件
        pages.value.forEach(page => {
          page.components = page.components.filter(component => !component.boundField)
        })
        selectedComponent.value = null
      } catch (error) {
        // 用户取消切换
        selectedTableId.value = ''
        return
      }
    }
  }
  
  try {
    const table = await bitable.base.getTableById(tableId)
    if (table) {
      const fieldMetaList = await table.getFieldMetaList()
      if (Array.isArray(fieldMetaList)) {
        // 过滤掉系统字段和不需要的字段类型
        availableFields.value = fieldMetaList
          .filter(field => field && field.name && field.id)
          .map(field => ({
            id: field.id,
            name: field.name,
            type: field.type
          }))
      }
    }
  } catch (error) {
    console.error('加载字段失败:', error)
    ElMessage.error('加载字段失败')
  }
}

const saveTemplate = () => {
  console.log('保存模板时的pages:', pages.value)
  emit('save', {
    id: currentTemplateId.value,
    name: templateName.value,
    pages: pages.value,
    tableId: selectedTableId.value
  })
  // 保存后清空画布
  clearCanvas()
}

const clearCanvas = () => {
  currentTemplateId.value = null
  pages.value = [
    {
      id: Date.now().toString(),
      components: []
    }
  ]
  currentPageIndex.value = 0
  templateName.value = DEFAULT_TEMPLATE_NAME
  selectedComponent.value = null
  selectedTableId.value = ''
  availableFields.value = []
}

const loadTemplate = (template) => {
  currentTemplateId.value = template.id
  templateName.value = template.name || DEFAULT_TEMPLATE_NAME
  // 兼容旧模板格式，旧模板只有 components 字段，新模板有 pages 字段
  if (template.pages && Array.isArray(template.pages)) {
    pages.value = template.pages
  } else if (template.components) {
    // 旧模板格式转换为新格式
    pages.value = [
      {
        id: Date.now().toString(),
        components: template.components
      }
    ]
  } else {
    pages.value = [
      {
        id: Date.now().toString(),
        components: []
      }
    ]
  }
  currentPageIndex.value = 0
  selectedComponent.value = null
  
  // 加载模板的表信息
  if (template.tableId) {
    selectedTableId.value = template.tableId
    // 延迟加载字段，确保表列表已经加载完成
    setTimeout(() => {
      loadFields(template.tableId, true)
    }, 0)
  }
}

onMounted(() => {
  // 加载表列表
  loadTables()
  
  window.addEventListener('resize', () => {
    // 触发响应式更新
    scale.value = scale.value
  })
})

defineExpose({
  save: saveTemplate,
  loadTemplate: loadTemplate,
  clearCanvas: clearCanvas
})
</script>

<style scoped>
.template-designer {
  display: flex;
  flex-direction: column;
  height: 70vh;
  width: 100%;
}

.designer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-bottom: 1px solid #e0e0e0;
  background: #f5f7fa;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
}

.page-tabs-container {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
}

.demo-tabs {
  flex: 1;
}

.demo-tabs .el-tabs__content {
  padding: 0;
}

.designer-content-wrapper {
  flex: 1;
  width: 100%;
  overflow: auto;
  position: relative;
}

.designer-main {
  display: flex;
  position: relative;
  width: 100%;
  min-height: 100%;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 48px;
  background: rgba(255, 255, 255, 0.95);
  border: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 100;
  transition: all 0.2s ease;
  color: #a0a0a0;
  pointer-events: auto;
}

.sidebar-collapse-btn:hover {
  background: #ffffff;
  color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
}

.sidebar-collapse-btn .collapse-icon {
  font-size: 10px;
  transition: transform 0.2s ease;
}

.sidebar-collapse-btn.is-collapsed .collapse-icon {
  transform: rotate(180deg);
}

.sidebar-collapse-btn-left {
  border-radius: 0 3px 3px 0;
  border-left: none;
  left: 0;
}

.sidebar-collapse-btn-left.is-collapsed {
  left: 0;
}

.sidebar-collapse-btn-right {
  border-radius: 3px 0 0 3px;
  border-right: none;
  right: 0;
}

.sidebar-collapse-btn-right.is-collapsed {
  right: 0;
}

.component-panel {
  width: 120px;
  border-right: 1px solid #e0e0e0;
  background: white;
  padding: 8px;
  overflow-y: auto;
  flex-shrink: 0;
  position: relative;
  transition: width 0.3s ease;
}

.component-panel.panel-collapsed {
  width: 36px;
  padding: 8px 4px;
}

.component-panel.panel-collapsed .panel-content {
  display: none;
}

.component-panel.panel-collapsed {
  width: 0;
  padding: 0;
  border-right: none;
  overflow: hidden;
}

.template-canvas-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  min-width: 0;
}

.template-canvas-container > * {
  max-width: 794px;
  width: 100%;
}

.collapse-bar {
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 794px;
  margin-top: 1px;
  margin-bottom: 2px;
  flex-shrink: 0;
}


/* 预览模式下的画布容器 - 保持与编辑模式一致的布局 */

.component-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  margin-bottom: 16px;
}

.component-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  padding: 6px 8px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  cursor: grab;
  transition: all 0.3s;
  gap: 6px;
}

.component-item:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.3);
}

.component-item:active {
  cursor: grabbing;
}

.component-icon {
  font-size: 16px;
  color: #409eff;
  flex-shrink: 0;
}

.component-name {
  font-size: 11px;
  color: #606266;
  white-space: nowrap;
}

.field-list {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-item {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  cursor: grab;
  transition: all 0.3s;
  font-size: 11px;
}

.field-item:hover {
  border-color: #67c23a;
  box-shadow: 0 2px 8px rgba(103, 194, 58, 0.3);
}

.field-item:active {
  cursor: grabbing;
}

.field-item el-icon {
  margin-right: 6px;
  color: #67c23a;
  font-size: 12px;
}

.property-panel {
  width: 120px;
  border-left: 1px solid #e0e0e0;
  background: white;
  padding: 8px;
  overflow-y: auto;
  flex-shrink: 0;
  position: relative;
  transition: width 0.3s ease;
}

.property-panel.panel-collapsed .panel-content {
  display: none;
}

.property-panel.panel-collapsed {
  width: 0;
  padding: 0;
  border-left: none;
  overflow: hidden;
}

.panel-content {
  transition: opacity 0.3s ease;
}

.page-tabs-container {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
}

.property-content h4 {
  margin: 0 0 16px 0;
  color: #303133;
  font-size: 14px;
  font-weight: 600;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f2f5;
}

.property-empty {
  color: #909399;
  text-align: center;
  padding-top: 40px;
  font-size: 12px;
}

.property-content .el-form {
  font-size: 12px;
}

.property-content .el-form-item {
  margin-bottom: 16px;
}

.property-content .el-form-item__label {
  font-size: 12px;
  width: 100%;
  text-align: left;
  padding-right: 0;
  padding-bottom: 6px;
  color: #606266;
  font-weight: 500;
}

.property-content .el-form-item__content {
  font-size: 12px;
  margin-left: 0 !important;
  width: 100%;
}

.property-content .el-input-number,
.property-content .el-select {
  width: 100%;
  border-radius: 6px;
  border: 1px solid #e4e7ed;
  transition: all 0.3s cubic-bezier(0.645, 0.045, 0.355, 1);
}

.property-content .el-input-number:hover,
.property-content .el-select:hover {
  border-color: #c6e2ff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.property-content .el-input-number.is-focus,
.property-content .el-select.is-focus {
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.2);
}

.property-content .el-button {
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 6px;
  transition: all 0.3s;
}

.property-content .el-button:hover {
  opacity: 0.9;
}

.property-content .el-form-item__content > span {
  color: #303133;
  font-size: 12px;
  line-height: 24px;
}

</style>
