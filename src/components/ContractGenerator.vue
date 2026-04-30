<template>
  <div class="contract-generator">
    <div class="header">
      <h3>{{ t('automatedContractGeneration') }}</h3>
    </div>
    
    <div class="steps">
      <el-steps :active="currentStep" finish-status="success" align-center>
        <el-step :title="t('selectTemplate')" />
        <el-step :title="t('selectData')" />
        <el-step :title="t('previewContract')" />
      </el-steps>
    </div>
    
    <div class="step-content">
      <div v-if="currentStep === 0" class="template-selection">
        <h4>{{ t('pleaseSelectContractTemplate') }}</h4>
        <div class="template-list">
          <div 
            v-for="template in templates" 
            :key="template.id" 
            class="template-item"
            :class="{ 'is-selected': selectedTemplate?.id === template.id }"
            @click="selectTemplate(template)"
          >
            <div class="template-preview">{{ template.name }}</div>
          </div>
        </div>
        <div class="step-actions">
          <el-button type="primary" @click="nextStep" :disabled="!selectedTemplate">{{ t('nextStep') }}</el-button>
        </div>
      </div>
      
      <div v-if="currentStep === 1" class="data-selection">
        <h4>{{ t('pleaseSelectDataToFill') }}</h4>
        
        <!-- 当模板没有关联表时显示的内容 -->
        <div v-if="!selectedTemplate?.tableId" class="no-table-message">
          <el-empty :description="t('templateNotAssociatedWithTable')" />
          <p style="margin-top: 16px; text-align: center;">{{ t('templateNotAssociatedWithTableMessage') }}</p>
        </div>
        
        <!-- 当模板有关联表时显示的内容 -->
        <div v-else class="data-table-wrapper">
          <el-table 
            :data="tableData" 
            style="width: 100%"
            stripe
            show-overflow-tooltip
            @selection-change="handleSelectionChange"
            @row-click="handleRowClick"
            v-loading="tableLoading"
            ref="tableRef"
          >
            <el-table-column type="selection" width="55" />
            <el-table-column 
              v-for="field in availableFields" 
              :key="field.id" 
              :prop="field.id" 
              :label="field.name" 
            />
          </el-table>
        </div>
        
        <div class="step-actions">
          <el-button @click="prevStep">{{ t('previousStep') }}</el-button>
          <el-button type="primary" @click="nextStep" :disabled="selectedTemplate?.tableId && selectedData.length === 0">{{ t('nextStep') }}</el-button>
        </div>
      </div>
      
      <div v-if="currentStep === 2" class="preview-section">
        <h4>{{ t('contractPreview') }}</h4>
        <div class="preview-content-wrapper">
          <div class="preview-container" style="position: relative;">
            <TemplateCanvas
              ref="templateCanvasRef"
              :components="currentPageComponents"
              :scale="1"
              :get-field-name="getFieldName"
              :editable="false"
            />
            <div class="page-navigation" v-if="totalPages > 1">
              <div class="page-arrow left-arrow" @click="prevPage" :class="{ 'disabled': currentPageIndex <= 0 }">
                <el-icon><ArrowLeft /></el-icon>
              </div>
              <div class="page-arrow right-arrow" @click="nextPage" :class="{ 'disabled': currentPageIndex >= totalPages - 1 }">
                <el-icon><ArrowRight /></el-icon>
              </div>
              <div class="page-indicator">
                {{ currentPageIndex + 1 }} / {{ totalPages }}
              </div>
            </div>
          </div>
        </div>
        <div class="data-navigator">
          <el-button @click="prevData" :disabled="currentDataIndex <= 0">{{ t('previousRecord') }}</el-button>
          <span class="data-index">{{ currentDataIndex + 1 }} / {{ selectedData.length }}</span>
          <el-button @click="nextData" :disabled="currentDataIndex >= selectedData.length - 1">{{ t('nextRecord') }}</el-button>
        </div>
        <div class="step-actions">
          <el-button @click="prevStep">{{ t('previousStep') }}</el-button>
          <el-button type="primary" @click="showDownloadOptions" :loading="isGenerating">{{ t('generateAndDownload') }}</el-button>
        </div>
        
        <!-- 下载选项弹窗 -->
        <el-dialog
          v-model="downloadDialogVisible"
          :title="t('selectDownloadFormat')"
          width="30%"
        >
          <div class="download-options">
            <el-radio-group v-model="downloadFormat">
              <el-radio label="pdf">{{ t('pdfFilePerRecord') }}</el-radio>
              <el-radio label="jpg">{{ t('jpgImagePerPage') }}</el-radio>
            </el-radio-group>
          </div>
          <template #footer>
            <span class="dialog-footer">
              <el-button @click="downloadDialogVisible = false">{{ t('cancel') }}</el-button>
              <el-button type="primary" @click="confirmDownload" :loading="isGenerating">{{ t('confirm') }}</el-button>
            </span>
          </template>
        </el-dialog>
      </div>
      

    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { bitable } from '@lark-base-open/js-sdk'
import { ElMessage } from 'element-plus'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { filterSupportedFields, processFieldValue } from '../utils/fieldUtils'
import TemplateCanvas from './TemplateCanvas.vue'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const { t } = useI18n()

// 安全的获取附件链接
const safeGetAttachmentUrls = async (field, recordId) => {
  try {
    return await field?.getAttachmentUrls(recordId) || []
  } catch (error) {
    console.warn('获取附件链接失败:', error);
    return []
  }
}

// 从recordId获取永久图片URL
const fetchImageUrl = async (field, recordId) => {
  if (!recordId) return null
  
  try {
    // 获取附件URL
    const imageUrls = await safeGetAttachmentUrls(field, recordId)

    if (imageUrls?.length > 0 && imageUrls[0]) {
      return imageUrls[0]
    }
          
  } catch (error) {
    console.error('获取图片URL失败:', error)
  }
  return null
}

const props = defineProps({
  templates: {
    type: Array,
    default: () => []
  }
})

const currentStep = ref(0)
const selectedTemplate = ref(null)
const selectedData = ref([])
const currentDataIndex = ref(0)
const tableData = ref([])
const tableLoading = ref(false)
const availableFields = ref([])
const tableRef = ref(null)
const templateCanvasRef = ref(null)
const isGenerating = ref(false)
const imageUrls = ref({}) // 存储图片URL，键是recordId，值是图片URL
const currentPageIndex = ref(0) // 当前页码索引
const downloadDialogVisible = ref(false) // 下载选项弹窗可见性
const downloadFormat = ref('pdf') // 下载格式：jpg 或 pdf

// 批量获取图片URL
const batchFetchImageUrls = async () => {
  if (selectedData.value.length === 0) return
  
  // 收集所有需要的recordId
  const pages = selectedTemplate.value?.pages || []
  // 从所有页面中获取组件
  const components = pages.flatMap(page => page.components || [])
  // 过滤出所有图片字段组件
  const imageComponents = components.filter(component => component.type === 'fieldImage')
  // 检查components中是否包含图片字段组件
  const hasImageComponent = imageComponents.length > 0
  if (!hasImageComponent) {
    console.log('合同中没有图片字段组件，无需获取图片URL')
    return
  }
  
  const recordIds = selectedData.value.map(data => data.id)
  console.log('recordIds', recordIds)
  if (recordIds.length === 0) {
    console.log('没有记录ID，无需获取图片URL')
    return
  }
  // 重新获取当前表格的数据,因为之前的表格数据中默认过滤了图片数据
  const tableId = selectedTemplate.value?.tableId
  const table = await bitable.base.getTableById(tableId)
  if (!table) {
    console.error('表格不存在')
    return
  }

  ElMessage.success(t('detectedImageFieldComponents', { count: imageComponents.length }))

  // 并发获取图片URL
  const imageFieldsPromises = imageComponents.map(component => table.getFieldById(component.boundField))
  const imageFields = await Promise.all(imageFieldsPromises)
  const recordIdArray = Array.from(recordIds)
  const promises = imageComponents.flatMap(component => {
    const fieldId = component.boundField
    const field = imageFields.find(f => f.id === fieldId)
    return recordIdArray.map(recordId => {
      return (async () => {
        try {
          if (field) {
            const url = await fetchImageUrl(field, recordId)
            if (url) {
              // 外层是recordId，里面是键值对，键是boundField，值是url
              if (!imageUrls.value[recordId]) {
                imageUrls.value[recordId] = {}
              }
              imageUrls.value[recordId][fieldId] = url
            }
          }
        } catch (error) {
          console.error(`获取图片URL失败: ${recordId}`, error)
        }
      })()
    })
  })
  await Promise.all(promises)
}

// 监听数据变化，批量获取图片URL
// watch([() => selectedData.value, () => selectedTemplate.value], async () => {
//   await batchFetchImageUrls()
// }, { deep: true })

// 监听当前数据索引变化，确保图片URL已加载
// watch(() => currentDataIndex.value, async () => {
//   await batchFetchImageUrls()
// })

const pageStyle = computed(() => ({
  width: '794px',
  height: '1123px'
}))

const getFieldName = (fieldId) => {
  // 这里可以根据fieldId返回字段名称，暂时返回空字符串
  return ''
}

// 递归处理字段文本内容中的字段节点
const processFieldTextContent = (content) => {
  if (!content || !Array.isArray(content)) return content

  return content.flatMap(node => {
    if (!node) return [node]

    if (node.type === 'fieldNode' && node.attrs?.fieldId) {
      // 对于字段节点，如果有实际数据值，直接转换为普通文本节点
      const fieldValue = getFieldValue(node.attrs.fieldId)
      if (fieldValue) {
        // 检查是否需要下划线
        const underline = node.attrs?.underline || false
        // 转换为普通文本节点，这样可以正常换行
        if (underline) {
          // 如果有下划线，使用带有下划线样式的文本
          return [{
            type: 'text',
            text: fieldValue,
            marks: [{ type: 'underline' }]
          }]
        } else {
          return [{
            type: 'text',
            text: fieldValue
          }]
        }
      } else {
        // 没有数据值时，保留为字段节点（占位符）
        return [{
          ...node,
          attrs: {
            ...node.attrs,
            fieldValue: ''
          }
        }]
      }
    } else if (node.content && Array.isArray(node.content)) {
      // 递归处理子节点
      return [{
        ...node,
        content: processFieldTextContent(node.content)
      }]
    }
    return [node]
  })
}

// 递归处理表格内容中的字段节点
const processTableContent = (content) => {
  if (!content || !Array.isArray(content)) return content

  return content.map(node => {
    if (!node) return node

    if (node.type === 'fieldNode' && node.attrs?.fieldId) {
      // 对于字段节点，如果有实际数据值，直接转换为普通文本节点
      const fieldValue = getFieldValue(node.attrs.fieldId)
      if (fieldValue) {
        // 检查是否需要下划线（从属性中获取）
        const underline = node.attrs?.underline || false
        // 检查是否有加粗标记（从 marks 中获取）
        const hasBold = node.marks?.some(mark => mark.type === 'bold') || false
        
        // 收集需要应用的标记
        const marks = []
        if (underline) {
          marks.push({ type: 'underline' })
        }
        if (hasBold) {
          marks.push({ type: 'bold' })
        }
        
        // 转换为普通文本节点，这样可以正常换行
        return {
          type: 'text',
          text: fieldValue,
          marks: marks.length > 0 ? marks : undefined
        }
      } else {
        // 没有数据值时，保留为字段节点（占位符）
        return {
          ...node,
          attrs: {
            ...node.attrs,
            fieldValue: ''
          }
        }
      }
    } else if (node.content && Array.isArray(node.content)) {
      // 递归处理子节点
      return {
        ...node,
        content: processTableContent(node.content)
      }
    }
    return node
  })
}

const previewComponents = computed(() => {
  const pages = selectedTemplate.value?.pages || []
  // 从所有页面中获取组件
  const components = pages.flatMap(page => page.components || [])
  // 为每个组件添加填充数据
  return components.map(component => {
    if (component.boundField) {
      // 如果组件绑定了字段，填充字段值
      const fieldValue = getFieldValue(component.boundField)
      if (component.type === 'fieldImage') {
        // 对于图片字段组件，使用imageUrls中的图片URL
        const recordId = selectedData.value[currentDataIndex.value]?.id
        const imageUrl = imageUrls.value[recordId]?.[component.boundField]
        const fieldImageComponent = {
          ...component,
          src: imageUrl || component.src
        }
        return fieldImageComponent
      } else {
        // 对于文本字段组件，使用字段值
        return {
          ...component,
          content: fieldValue || component.content
        }
      }
    } else if (component.type === 'fieldTextContainer') {
      // 对于字段文本容器组件，处理其内容中的字段节点
      if (component.content && typeof component.content === 'object') {
        const processedContent = processFieldTextContent(component.content.content || [])
        return {
          ...component,
          content: {
            ...component.content,
            content: processedContent
          }
        }
      } else {
        return component
      }
    } else if (component.type === 'tableContainer') {
      // 对于表格容器组件，处理其内容中的字段节点
      if (component.content && typeof component.content === 'object') {
        const processedContent = processTableContent(component.content.content || [])
        return {
          ...component,
          content: {
            ...component.content,
            content: processedContent
          }
        }
      } else {
        return component
      }
    }
    return component
  })
})

const totalPages = computed(() => {
  return selectedTemplate.value?.pages?.length || 0
})

const currentPageComponents = computed(() => {
  const pages = selectedTemplate.value?.pages || []
  const currentPage = pages[currentPageIndex.value]
  const components = currentPage?.components || []
  // 为每个组件添加填充数据
  return components.map(component => {
    if (component.boundField) {
      // 如果组件绑定了字段，填充字段值
      const fieldValue = getFieldValue(component.boundField)
      if (component.type === 'fieldImage') {
        // 对于图片字段组件，使用imageUrls中的图片URL
        const recordId = selectedData.value[currentDataIndex.value]?.id
        const imageUrl = imageUrls.value[recordId]?.[component.boundField]
        const fieldImageComponent = {
          ...component,
          src: imageUrl || component.src
        }
        return fieldImageComponent
      } else {
        // 对于文本字段组件，使用字段值
        return {
          ...component,
          content: fieldValue || component.content
        }
      }
    } else if (component.type === 'fieldTextContainer') {
      // 对于字段文本容器组件，处理其内容中的字段节点
      if (component.content && typeof component.content === 'object') {
        const processedContent = processFieldTextContent(component.content.content || [])
        return {
          ...component,
          content: {
            ...component.content,
            content: processedContent
          }
        }
      } else {
        return component
      }
    } else if (component.type === 'tableContainer') {
      // 对于表格容器组件，处理其内容中的字段节点
      if (component.content && typeof component.content === 'object') {
        const processedContent = processTableContent(component.content.content || [])
        return {
          ...component,
          content: {
            ...component.content,
            content: processedContent
          }
        }
      } else {
        return component
      }
    }
    return component
  })
})

// 页面导航方法
const prevPage = () => {
  if (currentPageIndex.value > 0) {
    currentPageIndex.value--
  }
}

const nextPage = () => {
  if (currentPageIndex.value < totalPages.value - 1) {
    currentPageIndex.value++
  }
}

const selectTemplate = (template) => {
  selectedTemplate.value = template
  console.log('选择模板:', template)
  selectedData.value = []
  currentDataIndex.value = 0
  currentPageIndex.value = 0 // 重置页码索引
  currentStep.value = 0 // 重置步骤为第一步
  
  // 如果模板有关联的表，加载表数据
  if (template.tableId) {
    loadTableData(template.tableId)
  } else {
    tableData.value = []
  }
}

const handleSelectionChange = (selection) => {
  selectedData.value = selection
}

const handleRowClick = (row, column, event) => {
  // 点击复选框列时不触发行点击事件
  if (column.type === 'selection') {
    return
  }
  
  // 切换行的选中状态
  if (tableRef.value) {
    const isSelected = selectedData.value.some(item => item.id === row.id)
    
    if (isSelected) {
      tableRef.value.toggleRowSelection(row, false)
    } else {
      tableRef.value.toggleRowSelection(row, true)
    }
  }
}

const nextStep = async () => {
  if (currentStep.value === 1) {
    // 在第二步点击下一步时，批量获取图片URL
    await batchFetchImageUrls()
  }
  
  if (currentStep.value < 2) {
    currentStep.value++
  } else {
    // 在预览步骤时，直接调用生成函数
    generateContracts()
  }
}

const prevStep = () => {
  currentStep.value--
}

const prevData = () => {
  if (currentDataIndex.value > 0) {
    currentDataIndex.value--
  }
}

const nextData = () => {
  if (currentDataIndex.value < selectedData.value.length - 1) {
    currentDataIndex.value++
  }
}

// 显示下载选项弹窗
const showDownloadOptions = () => {
  downloadDialogVisible.value = true
}

// 确认下载
const confirmDownload = async () => {
  downloadDialogVisible.value = false
  
  if (downloadFormat.value === 'jpg') {
    // 保持原有的 JPG 下载逻辑
    await generateContracts()
  } else if (downloadFormat.value === 'pdf') {
    // 新的 PDF 下载逻辑
    await generatePDFContracts()
  }
}

// 生成 PDF 合同
const generatePDFContracts = async () => {
  if (!templateCanvasRef.value) {
    ElMessage.error(t('failedToGetCanvas'))
    return
  }
  
  isGenerating.value = true
  
  try {
    const canvasElement = templateCanvasRef.value.$el.querySelector('.a4-page')
    
    if (!canvasElement) {
      ElMessage.error(t('failedToGetA4Page'))
      return
    }
    
    const totalContracts = selectedData.value.length || 1
    const pages = selectedTemplate.value?.pages || []
    
    for (let i = 0; i < totalContracts; i++) {
      // 如果有选中数据，切换到对应的数据
      if (selectedData.value.length > 0) {
        currentDataIndex.value = i
      }
      
      // 创建新的 PDF 实例
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })
      
      // 遍历所有页面
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
        // 切换到当前页面
        currentPageIndex.value = pageIndex
        // 等待DOM更新
        await new Promise(resolve => setTimeout(resolve, 300))
        
        // 等待所有图片加载完成
        await waitForImagesLoad(canvasElement)
        
        // 生成图片
        const canvas = await html2canvas(canvasElement, {
          scale: 2, // 提高清晰度
          useCORS: true, // 允许跨域图片
          logging: false,
          allowTaint: true, // 允许加载跨域图片
          backgroundColor: null, // 保持背景透明
          imageTimeout: 10000, // 图片加载超时时间
          removeContainer: false // 不移除容器
        })
        
        // 添加页面到 PDF（除了第一页）
        if (pageIndex > 0) {
          pdf.addPage()
        }
        
        // 将图片添加到 PDF
        const imgData = canvas.toDataURL('image/jpeg', 0.95)
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297) // A4 尺寸：210mm × 297mm
      }
      
      // 保存 PDF 文件
      const fileName = `合同_${selectedTemplate?.name || '未命名'}_${i + 1}.pdf`
      pdf.save(fileName)
      
      // 避免浏览器下载限制，添加延迟
      if (i < totalContracts - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }
    
    ElMessage.success(t('successfullyGeneratedPdfContracts', { count: totalContracts }))
  } catch (error) {
    console.error('生成 PDF 合同失败:', error)
    ElMessage.error(t('failedToGeneratePdfContract'))
  } finally {
    isGenerating.value = false
  }
}

const getFieldValue = (fieldId) => {
  if (!fieldId || selectedData.value.length === 0) return ''
  const data = selectedData.value[currentDataIndex.value]
  return data[fieldId] || ''
}

const loadTableData = async (tableId) => {
  if (!tableId) {
    tableData.value = []
    availableFields.value = []
    return
  }
  
  try {
    tableLoading.value = true
    const table = await bitable.base.getTableById(tableId)
    let gridViewId = null
    if (table) {
      // 加载字段信息
      let fieldMetaList = []
      try {
        // 获取所有视图
        const views = await table.getViewMetaList()
        if (Array.isArray(views)) {
          // 查找第一个GridView
          const gridType = 1
          const gridView = views.find(view => view.type === gridType)
          if (gridView) {
            // 使用GridView获取有序字段
            gridViewId = gridView.id
            const view = await table.getViewById(gridView.id)
            fieldMetaList = await view.getFieldMetaList()
          }
        }
      } catch (viewError) {
        console.error('获取视图失败:', viewError)
        // 继续执行，使用表的字段
      }
      
      // 如果没有找到GridView或获取视图失败，使用表的字段
      if (!fieldMetaList || fieldMetaList.length === 0) {
        fieldMetaList = await table.getFieldMetaList()
      }
      
      if (Array.isArray(fieldMetaList)) {
        // 过滤支持的字段
        const supportedFields = filterSupportedFields(fieldMetaList)
        availableFields.value = supportedFields
          .map(field => ({
            id: field.id,
            name: field.name,
            type: field.type,
            field: field  // 保存原始字段对象，用于获取 cell
          }))
      }
      
      // 加载表数据
      const pageResult = await table.getRecords({ viewId: gridViewId })
      if (pageResult && Array.isArray(pageResult.records)) {
        const records = pageResult.records
        tableData.value = await Promise.all(records.map(async record => {
          const data = {
            // 添加记录id，用于唯一标识一条记录
            id: record.id || record.recordId || `record_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
          }
          for (const field of availableFields.value) {
            if (typeof record.getCellValue === 'function') {
              const value = record.getCellValue(field.id)
              data[field.id] = processFieldValue(field.type, value, field.field)
            } else if (record.fields && record.fields[field.id]) {
              const fieldValue = record.fields[field.id]
              data[field.id] = processFieldValue(field.type, fieldValue, field.field)
            }
          }
          return data
        }))
      }
    }
  } catch (error) {
    console.error('加载表数据失败:', error)
    ElMessage.error(t('failedToLoadTableData'))
  } finally {
    tableLoading.value = false
  }
}

const generateContracts = async () => {
  if (!templateCanvasRef.value) {
    ElMessage.error(t('failedToGetCanvas'))
    return
  }
  
  isGenerating.value = true
  
  try {
    const canvasElement = templateCanvasRef.value.$el.querySelector('.a4-page')
    
    if (!canvasElement) {
      ElMessage.error(t('failedToGetA4Page'))
      return
    }
    
    const totalContracts = selectedData.value.length || 1
    const pages = selectedTemplate.value?.pages || []
    
    for (let i = 0; i < totalContracts; i++) {
      // 如果有选中数据，切换到对应的数据
      if (selectedData.value.length > 0) {
        currentDataIndex.value = i
      }
      
      // 遍历所有页面
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
        // 切换到当前页面
        currentPageIndex.value = pageIndex
        // 等待DOM更新
        await new Promise(resolve => setTimeout(resolve, 300))
        
        // 等待所有图片加载完成
        await waitForImagesLoad(canvasElement)
        
        // 生成图片
        const canvas = await html2canvas(canvasElement, {
          scale: 2, // 提高清晰度
          useCORS: true, // 允许跨域图片
          logging: false,
          allowTaint: true, // 允许加载跨域图片
          backgroundColor: null, // 保持背景透明
          imageTimeout: 10000, // 图片加载超时时间
          removeContainer: false // 不移除容器
        })
        
        // 转换为Blob并下载
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            
            // 生成文件名
            const fileName = `合同_${selectedTemplate?.name || '未命名'}_${i + 1}_页面${pageIndex + 1}.jpg`
            link.download = fileName
            
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            URL.revokeObjectURL(url)
          }
        }, 'image/jpeg', 0.95)
        
        // 避免浏览器下载限制，添加延迟
        if (pageIndex < pages.length - 1 || i < totalContracts - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
      }
    }
    
    ElMessage.success(t('successfullyGeneratedContracts', { count: totalContracts, pages: pages.length }))
  } catch (error) {
    console.error('生成合同失败:', error)
    ElMessage.error(t('failedToGenerateContract'))
  } finally {
    isGenerating.value = false
  }
}

// 等待所有图片加载完成
const waitForImagesLoad = (element) => {
  return new Promise((resolve) => {
    const images = element.querySelectorAll('img')
    if (images.length === 0) {
      resolve()
      return
    }
    
    let loaded = 0
    images.forEach(img => {
      if (img.complete) {
        loaded++
      } else {
        img.onload = () => {
          loaded++
          if (loaded === images.length) {
            resolve()
          }
        }
        img.onerror = () => {
          loaded++
          if (loaded === images.length) {
            resolve()
          }
        }
      }
    })
    
    // 如果所有图片都已经加载完成
    if (loaded === images.length) {
      resolve()
    }
    
    // 设置超时，避免图片加载失败导致无限等待
    setTimeout(resolve, 5000)
  })
}

// 监听模板变化，加载对应的数据
watch(() => selectedTemplate.value, (newTemplate) => {
  if (newTemplate && newTemplate.tableId) {
    loadTableData(newTemplate.tableId)
  }
}, { immediate: true })

// 监听模板数据变化，重置状态
watch(() => props.templates, (newTemplates) => {
  // 当模板数据变化时，重置所有状态
  currentStep.value = 0
  selectedTemplate.value = null
  selectedData.value = []
  currentDataIndex.value = 0
  tableData.value = []
  availableFields.value = []
  
  // 不自动选择第一个模板，让用户主动选择
}, { deep: true })

// 监听步骤变化，当回到选择数据步骤时恢复选中状态
watch(() => currentStep.value, (newStep) => {
  if (newStep === 1 && selectedData.value.length > 0) {
    // 等待DOM更新，确保表格组件已经渲染
    setTimeout(() => {
      if (tableRef.value) {
        
        // 先清空所有选中状态，避免重复选中
        tableRef.value.clearSelection()
        
        // 遍历所有选中的数据，找到对应的行并选中
        selectedData.value.forEach(selectedRow => {
          console.log('尝试恢复选中:', selectedRow.id)
          const row = tableData.value.find(row => row.id === selectedRow.id)
          if (row) {
            console.log('找到匹配的行:', row.id)
            tableRef.value.toggleRowSelection(row, true)
          } else {
            console.log('未找到匹配的行:', selectedRow.id)
          }
        })
      } else {
        console.log('tableRef.value 仍然为 null')
      }
    }, 100)
  }
})

// 组件挂载时，不默认选择模板
onMounted(() => {
  // 不自动选择第一个模板，让用户主动选择
})
</script>

<style scoped>
.contract-generator {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.header {
  margin-bottom: 16px;
}

.header h3 {
  margin: 0;
}

.steps {
  margin-bottom: 24px;
}

.step-content {
  flex: 1;
  overflow-y: auto;
}

.template-selection h4,
.data-selection h4,
.preview-section h4,
.generate-section h4 {
  margin-bottom: 16px;
}

.template-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

.template-item {
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
}

.template-item:hover {
  border-color: #409eff;
}

.template-item.is-selected {
  border-color: #409eff;
  box-shadow: 0 2px 12px rgba(64, 158, 255, 0.3);
}

.template-preview {
  height: 120px;
  background: #f5f7fa;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #606266;
}

.preview-content-wrapper {
  overflow-x: auto;
  width: 100%;
  margin-bottom: 16px;
  display: flex;
  justify-content: center;
}

.preview-container {
  display: flex;
  justify-content: flex-start;
  min-height: 1123px;
  width: 794px;
  flex-shrink: 0;
}

.data-navigator {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.data-index {
  color: #606266;
}

.generate-info {
  text-align: center;
  padding: 40px;
}

.generate-info p {
  margin: 8px 0;
}

.step-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 24px;
}

.page-navigation {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}

.page-arrow {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  transition: all 0.3s;
  pointer-events: auto;
}

.page-arrow:hover:not(.disabled) {
  background-color: rgba(255, 255, 255, 1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.page-arrow.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.left-arrow {
  margin-left: -10px;
}

.right-arrow {
  margin-right: 10px;
}

.page-indicator {
  position: absolute;
  top: 4px;
  left: 50%;
  transform: translateX(-50%);
  background-color: rgba(255, 255, 255, 0.8);
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 14px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  pointer-events: auto;
}
</style>
