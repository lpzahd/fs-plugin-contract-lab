<template>
  <div class="template-manager">
    <div class="header">
      <h3>{{ t('templateManager') }}</h3>
      <el-button type="primary" @click="showDesigner">{{ t('newTemplate') }}</el-button>
    </div>
    
    <el-tabs v-model="activeTab" class="template-tabs">
      <el-tab-pane :label="t('officialTemplates')" name="official">
        <div class="template-list">
          <div class="template-item placeholder-item">
            <div class="placeholder-content">
              <el-empty :description="t('comingSoon')" />
              <p style="margin-top: 16px; text-align: center; color: #999;">{{ t('officialTemplatesComingSoon') }}</p>
            </div>
          </div>
        </div>
      </el-tab-pane>
      
      <el-tab-pane :label="t('customTemplates')" name="custom">
        <div class="template-list">
          <div v-for="template in customTemplates" :key="template.id" class="template-item">
            <div class="template-preview">{{ template.name }}</div>
            <div class="template-actions">
              <el-button size="small" @click="useTemplate(template)">{{ t('edit') }}</el-button>
              <el-button size="small" type="danger" @click="deleteTemplate(template.id)">{{ t('delete') }}</el-button>
            </div>
          </div>
          <div v-if="customTemplates.length === 0" class="empty-tip">{{ t('noCustomTemplates') }}</div>
        </div>
      </el-tab-pane>
    </el-tabs>
    
    <el-dialog v-model="designerVisible" :title="t('templateDesigner')" width="90%" :close-on-click-modal="false">
      <TemplateDesigner ref="designerRef" @save="handleSaveTemplate" />
      <template #footer>
        <el-button @click="designerVisible = false">{{ t('cancel') }}</el-button>
        <el-button type="primary" @click="saveTemplate">{{ t('save') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import TemplateDesigner from './TemplateDesigner.vue'
import { bitable } from '@lark-base-open/js-sdk'
import { ElMessage } from 'element-plus'
import { TableNames } from '../config/tableConfig'
import { DEFAULT_TEMPLATE_NAME } from '../config/constants'

const { t } = useI18n()

const activeTab = ref('official')
const designerVisible = ref(false)
const designerRef = ref(null)

const officialTemplates = reactive([
  { id: 'official-1', name: '销售合同模板' },
  { id: 'official-2', name: '采购合同模板' },
  { id: 'official-3', name: '劳动合同模板' }
])

const customTemplates = reactive([])
const templateTable = ref(null)

const loadTemplatesFromTable = async () => {
  try {
    console.log('开始加载模板')
    // 查找'数据表_合同模板'表
    const tableList = await bitable.base.getTableMetaList()
    
    // 检查tableList是否存在且是数组
    if (!Array.isArray(tableList)) {
      console.error('获取表格列表失败，返回值不是数组:', tableList)
      ElMessage.error(t('failedToGetTableList'))
      return
    }
    
    const templateTableMeta = tableList.find(table => table.name === TableNames.TEMPLATE)
    
    if (templateTableMeta) {
      const table = await bitable.base.getTableById(templateTableMeta.id)
      
      // 检查table是否存在
      if (!table) {
        console.error('获取表对象失败:', table)
        ElMessage.error(t('failedToGetTableObject'))
        return
      }
      
      try {
        // 获取表的字段信息，用于根据字段名称查找字段ID
        const fieldMetaList = await table.getFieldMetaList()
        
        // 检查fieldMetaList是否存在且是数组
        if (!Array.isArray(fieldMetaList)) {
          console.error('获取字段信息失败，返回值不是数组:', fieldMetaList)
          ElMessage.error(t('failedToGetFieldInfo'))
          return
        }
        
        // 构建字段名称到字段ID的映射
        const fieldNameToId = {}
        fieldMetaList.forEach(field => {
          if (field && field.name && field.id) {
            fieldNameToId[field.name] = field.id
          }
        })
        
        // 确保所有需要的字段都存在
        const requiredFields = ['模板ID', '模板名称', '模板数据', '模板表ID']
        const missingFields = requiredFields.filter(fieldName => !fieldNameToId[fieldName])
        if (missingFields.length > 0) {
          console.error('缺少必要字段:', missingFields)
          ElMessage.error(`${t('missingRequiredFields')} ${missingFields.join(', ')}`)
          return
        }
        
        try {
          // 读取所有记录 - 尝试使用空参数对象
          console.log('尝试获取记录...')
          const pageResult = await table.getRecords({})
          const records = pageResult.records
          
          // 检查records是否存在且是数组
          if (!Array.isArray(records)) {
            console.error('获取记录失败，返回值不是数组:', records)
            ElMessage.error(t('failedToGetRecords'))
            return
          }
          
          // 清空现有模板
          customTemplates.length = 0
          
          // 转换记录为模板数据
          for (const record of records) {
            try {
              if (record) {
                let templateId, templateName, templateDataStr;
                
                // 尝试使用getCellValue方法获取值
                if (typeof record.getCellValue === 'function') {
                  templateId = record.getCellValue(fieldNameToId['模板ID'])
                  templateName = record.getCellValue(fieldNameToId['模板名称'])
                  templateDataStr = record.getCellValue(fieldNameToId['模板数据'])
                } 
                // 直接从fields属性获取值（适应新的数据结构）
                else if (record.fields) {
                  // 模板ID字段
                  const idField = record.fields[fieldNameToId['模板ID']]
                  if (idField && Array.isArray(idField) && idField.length > 0) {
                    templateId = idField[0].text || idField[0]
                  }
                  
                  // 模板名称字段
                  const nameField = record.fields[fieldNameToId['模板名称']]
                  if (nameField && Array.isArray(nameField) && nameField.length > 0) {
                    templateName = nameField[0].text || nameField[0]
                  }
                  
                  // 模板数据字段
                  const dataField = record.fields[fieldNameToId['模板数据']]
                  if (dataField && Array.isArray(dataField) && dataField.length > 0) {
                    templateDataStr = dataField.map(item => item.text || item).join('')
                  }
                }
                
                // 尝试获取模板表ID
                let tableId = null
                if (typeof record.getCellValue === 'function') {
                  tableId = record.getCellValue(fieldNameToId['模板表ID'])
                } else if (record.fields && record.fields[fieldNameToId['模板表ID']]) {
                  const tableIdField = record.fields[fieldNameToId['模板表ID']]
                  tableId = Array.isArray(tableIdField) ? tableIdField[0]?.text || tableIdField[0] : tableIdField
                }
                
                if (templateId) {
                  const templateData = JSON.parse(templateDataStr || '[]')
                  const template = {
                    id: templateId,
                    name: templateName || DEFAULT_TEMPLATE_NAME,
                    pages: templateData,
                    tableId: tableId
                  }
                  customTemplates.push(template)
                } else {
                  console.error('无法获取模板ID:', record)
                }
              } else {
                console.error('无效的记录对象:', record)
              }
            } catch (error) {
              console.error('解析模板数据失败:', error)
            }
          }
          console.log('模板加载完成，共加载:', customTemplates.length, '个模板')
        } catch (error) {
          console.error('获取记录失败:', error)
          // 尝试使用其他方式获取记录
          try {
            console.log('尝试使用不同参数获取记录...')
            // 尝试使用字段ID数组作为参数
            const fieldIds = Object.values(fieldNameToId)
            const records = await table.getRecords({ fields: fieldIds })
            
            if (!Array.isArray(records)) {
              console.error('获取记录失败，返回值不是数组:', records)
              ElMessage.error(t('failedToGetRecords'))
              return
            }
            
            // 清空现有模板
            customTemplates.length = 0
            
            // 转换记录为模板数据
            for (const record of records) {
              try {
                if (record && typeof record.getCellValue === 'function') {
                  const templateDataStr = record.getCellValue(fieldNameToId['模板数据'])
                  const templateData = JSON.parse(templateDataStr || '[]')
                  const template = {
                    id: record.getCellValue(fieldNameToId['模板ID']),
                    name: record.getCellValue(fieldNameToId['模板名称']),
                    pages: templateData,
                  }
                  customTemplates.push(template)
                } else {
                  console.error('无效的记录对象:', record)
                }
              } catch (error) {
                console.error('解析模板数据失败:', error)
              }
            }
            console.log('模板加载完成，共加载:', customTemplates.length, '个模板')
          } catch (error2) {
            console.error('第二次尝试获取记录失败:', error2)
            ElMessage.error(t('failedToGetRecords'))
          }
        }
      } catch (error) {
        console.error('获取字段信息失败:', error)
        ElMessage.error(t('failedToGetFieldInfo'))
      }
    }
  } catch (error) {
    console.error('加载模板失败:', error)
    ElMessage.error(t('failedToLoadTemplates'))
  }
}

const saveTemplateToTable = async (templateData) => {
  try {
    // 确保templateData是普通对象，不是Vue响应式对象
    const plainTemplateData = JSON.parse(JSON.stringify(templateData))
    
    // 直接查找模板表，不依赖缓存
    const tableList = await bitable.base.getTableMetaList()
    
    // 检查tableList是否存在且是数组
    if (!Array.isArray(tableList)) {
      console.error('获取表格列表失败，返回值不是数组:', tableList)
      ElMessage.error(t('failedToGetTableList'))
      return null
    }
    
    const templateTableMeta = tableList.find(table => table.name === TableNames.TEMPLATE)
    
    if (!templateTableMeta) {
      ElMessage.error(t('templateTableDoesNotExist'))
      return null
    }
    
    const table = await bitable.base.getTableById(templateTableMeta.id)
    
    // 检查table是否存在
    if (!table) {
      console.error('获取表对象失败:', table)
      ElMessage.error(t('failedToGetTableObject'))
      return null
    }
    
    try {
      // 获取表的字段信息，用于根据字段名称查找字段ID
      const fieldMetaList = await table.getFieldMetaList()
      
      // 检查fieldMetaList是否存在且是数组
      if (!Array.isArray(fieldMetaList)) {
        console.error('获取字段信息失败，返回值不是数组:', fieldMetaList)
        ElMessage.error(t('failedToGetFieldInfo'))
        return null
      }
      
      // 构建字段名称到字段ID的映射
      const fieldNameToId = {}
      fieldMetaList.forEach(field => {
        if (field && field.name && field.id) {
          fieldNameToId[field.name] = field.id
        }
      })
      
      // 确保所有需要的字段都存在
      const requiredFields = ['模板ID', '模板名称', '模板表ID', '模板数据', '创建时间', '更新时间']
      const missingFields = requiredFields.filter(fieldName => !fieldNameToId[fieldName])
      if (missingFields.length > 0) {
        console.error('缺少必要字段:', missingFields)
        ElMessage.error(`${t('missingRequiredFields')} ${missingFields.join(', ')}`)
        return null
      }
      
      // 检查是否有模板表ID字段
      const hasTableIdField = !!fieldNameToId['模板表ID']
      
      if (plainTemplateData.id) {
        // 更新现有模板
        console.log('更新现有模板，ID:', plainTemplateData.id)
        
        try {
          // 尝试使用空参数对象获取记录
          console.log('尝试获取记录...')
          const pageResult = await table.getRecords({})
          console.log('获取到的结果:', pageResult)
          const records = pageResult.records
          console.log('获取到的记录:', records)
          
          // 检查records是否存在且是数组
          if (!Array.isArray(records)) {
            console.error('获取记录失败，返回值不是数组:', records)
            ElMessage.error(t('failedToGetRecords'))
            return null
          }
          
          // 查找记录时使用字段ID
          const templateIdFieldId = fieldNameToId['模板ID']
          const record = records.find(r => {
            if (!r) return false
            
            // 尝试使用getCellValue方法获取值
            if (typeof r.getCellValue === 'function') {
              return r.getCellValue(templateIdFieldId) === plainTemplateData.id
            }
            // 直接从fields属性获取值（适应新的数据结构）
            else if (r.fields) {
              const idField = r.fields[templateIdFieldId]
              if (idField && Array.isArray(idField) && idField.length > 0) {
                const recordId = idField[0].text || idField[0]
                return recordId === plainTemplateData.id
              }
            }
            return false
          })
          console.log('找到的记录:', record)
          
          if (record) {
            console.log('开始更新记录')
            // 使用普通字符串值，避免传递响应式对象
            const nameValue = plainTemplateData.name || DEFAULT_TEMPLATE_NAME
            const dataValue = JSON.stringify(plainTemplateData.pages || [])
            const timeValue = new Date().getTime()
            
            console.log('准备更新的值:', { nameValue, dataValue, timeValue })
            
            // 构建更新字段对象
            const updateFields = {
              [fieldNameToId['模板名称']]: nameValue,
              [fieldNameToId['模板数据']]: dataValue,
              [fieldNameToId['更新时间']]: timeValue
            }
            
            // 如果有模板表ID字段且模板数据中有表ID，则更新模板表ID
            if (hasTableIdField && plainTemplateData.tableId) {
              updateFields[fieldNameToId['模板表ID']] = plainTemplateData.tableId
            }
            
            // 使用字段ID更新记录
            await table.setRecord(record.recordId, {
              fields: updateFields
            })
            console.log('记录更新成功')
          }
        } catch (error) {
          console.error('获取记录失败:', error)
          // 尝试使用其他方式获取记录
          try {
            console.log('尝试使用不同参数获取记录...')
            // 尝试使用字段ID数组作为参数
            const fieldIds = Object.values(fieldNameToId)
            const records = await table.getRecords({ fields: fieldIds })
            console.log('使用字段ID获取到的记录:', records)
            
            if (!Array.isArray(records)) {
              console.error('获取记录失败，返回值不是数组:', records)
              ElMessage.error(t('failedToGetRecords'))
              return null
            }
            
            // 查找记录时使用字段ID
            const templateIdFieldId = fieldNameToId['模板ID']
            const record = records.find(r => {
              if (!r) return false
              
              // 尝试使用getCellValue方法获取值
              if (typeof r.getCellValue === 'function') {
                return r.getCellValue(templateIdFieldId) === plainTemplateData.id
              }
              // 直接从fields属性获取值（适应新的数据结构）
              else if (r.fields) {
                const idField = r.fields[templateIdFieldId]
                if (idField && Array.isArray(idField) && idField.length > 0) {
                  const recordId = idField[0].text || idField[0]
                  return recordId === plainTemplateData.id
                }
              }
              return false
            })
            console.log('找到的记录:', record)
            
            if (record) {
              console.log('开始更新记录')
              // 使用普通字符串值，避免传递响应式对象
              const nameValue = plainTemplateData.name || DEFAULT_TEMPLATE_NAME
              const dataValue = JSON.stringify(plainTemplateData.pages || [])
              const timeValue = new Date().getTime()
              
              console.log('准备更新的值:', { nameValue, dataValue, timeValue })
              
              // 使用字段ID更新记录
              // 构建更新字段对象
              const updateFields = {
                [fieldNameToId['模板名称']]: nameValue,
                [fieldNameToId['模板数据']]: dataValue,
                [fieldNameToId['更新时间']]: timeValue
              }
              
              // 如果有模板表ID字段且模板数据中有表ID，则更新模板表ID
              if (hasTableIdField && plainTemplateData.tableId) {
                updateFields[fieldNameToId['模板表ID']] = plainTemplateData.tableId
              }
              
              await table.setRecord(record.recordId, {
                fields: updateFields
              })
              console.log('记录更新成功')
            }
          } catch (error2) {
            console.error('第二次尝试获取记录失败:', error2)
            ElMessage.error(t('failedToGetRecords'))
            return null
          }
        }
        
        ElMessage.success(t('templateSavedSuccessfully'))
        return plainTemplateData.id
      } else {
        // 新增模板
        console.log('新增模板')
        const newId = Date.now().toString()
        console.log('新模板ID:', newId)
        
        // 构建普通的fields对象，使用字段ID作为键
        const fields = {
          [fieldNameToId['模板ID']]: newId,
          [fieldNameToId['模板名称']]: plainTemplateData.name || DEFAULT_TEMPLATE_NAME,
          [fieldNameToId['模板数据']]: JSON.stringify(plainTemplateData.pages || []),
          // [fieldNameToId['创建时间']]: new Date().getTime(),
          // [fieldNameToId['更新时间']]: new Date().getTime(),
        }
        
        // 如果有模板表ID字段且模板数据中有表ID，则添加模板表ID
        if (hasTableIdField && plainTemplateData.tableId) {
          fields[fieldNameToId['模板表ID']] = plainTemplateData.tableId
        }
        console.log('准备添加的字段:', fields)
        
        try {
          await table.addRecord({ fields })
          console.log('记录添加成功')
          // 更新模板ID
          templateData.id = newId
          ElMessage.success(t('templateSavedSuccessfully'))
          return newId
        } catch (error) {
          console.error('添加记录失败:', error)
          ElMessage.error(t('failedToAddRecord'))
          return null
        }
      }
    } catch (error) {
      console.error('获取字段信息失败:', error)
      ElMessage.error(t('failedToGetFieldInfo'))
      return null
    }
  } catch (error) {
    console.error('保存模板失败:', error)
    ElMessage.error(t('failedToSaveTemplate'))
    return null
  }
}

const deleteTemplateFromTable = async (templateId) => {
  try {
    console.log('开始删除模板，ID:', templateId)
    
    // 直接查找模板表，不依赖缓存
    const tableList = await bitable.base.getTableMetaList()
    console.log('获取到的表格列表:', tableList)
    
    // 检查tableList是否存在且是数组
    if (!Array.isArray(tableList)) {
      console.error('获取表格列表失败，返回值不是数组:', tableList)
      ElMessage.error(t('failedToGetTableList'))
      return
    }
    
    const templateTableMeta = tableList.find(table => table.name === TableNames.TEMPLATE)
    
    if (templateTableMeta) {
      const table = await bitable.base.getTableById(templateTableMeta.id)
      console.log('获取到的表对象:', table)
      
      // 检查table是否存在
      if (!table) {
        console.error('获取表对象失败:', table)
        ElMessage.error(t('failedToGetTableObject'))
        return
      }
      
      try {
        // 获取表的字段信息，用于根据字段名称查找字段ID
        const fieldMetaList = await table.getFieldMetaList()
        
        // 检查fieldMetaList是否存在且是数组
        if (!Array.isArray(fieldMetaList)) {
          console.error('获取字段信息失败，返回值不是数组:', fieldMetaList)
          ElMessage.error(t('failedToGetFieldInfo'))
          return
        }
        
        // 构建字段名称到字段ID的映射
        const fieldNameToId = {}
        fieldMetaList.forEach(field => {
          if (field && field.name && field.id) {
            fieldNameToId[field.name] = field.id
          }
        })
        console.log('字段名称到ID的映射:', fieldNameToId)
        
        // 确保模板ID字段存在
        if (!fieldNameToId['模板ID']) {
          console.error('缺少模板ID字段')
          ElMessage.error('缺少模板ID字段')
          return
        }
        
        try {
          // 尝试使用空参数对象获取记录
          console.log('尝试获取记录...')
          const pageResult = await table.getRecords({})
          console.log('获取到的结果:', pageResult)
          const records = pageResult.records
          console.log('获取到的记录:', records)
          
          // 检查records是否存在且是数组
          if (!Array.isArray(records)) {
            console.error('获取记录失败，返回值不是数组:', records)
            ElMessage.error(t('failedToGetRecords'))
            return
          }
          
          const record = records.find(r => {
            if (!r) return false
            
            // 尝试使用getCellValue方法获取值
            if (typeof r.getCellValue === 'function') {
              return r.getCellValue(fieldNameToId['模板ID']) === templateId
            }
            // 直接从fields属性获取值（适应新的数据结构）
            else if (r.fields) {
              const idField = r.fields[fieldNameToId['模板ID']]
              if (idField && Array.isArray(idField) && idField.length > 0) {
                const recordId = idField[0].text || idField[0]
                return recordId === templateId
              }
            }
            return false
          })
          console.log('找到的记录:', record)
          
          if (record) {
            await table.deleteRecord(record.recordId);
            ElMessage.success(t('templateDeletedSuccessfully'))
          }
        } catch (error) {
          console.error('获取记录失败:', error)
          // 尝试使用其他方式获取记录
          try {
            console.log('尝试使用不同参数获取记录...')
            // 尝试使用字段ID数组作为参数
            const fieldIds = Object.values(fieldNameToId)
            const records = await table.getRecords({ fields: fieldIds })
            console.log('使用字段ID获取到的记录:', records)
            
            if (!Array.isArray(records)) {
              console.error('获取记录失败，返回值不是数组:', records)
              ElMessage.error(t('failedToGetRecords'))
              return
            }
            
            const record = records.find(r => {
              if (!r) return false
              
              // 尝试使用getCellValue方法获取值
              if (typeof r.getCellValue === 'function') {
                return r.getCellValue(fieldNameToId['模板ID']) === templateId
              }
              // 直接从fields属性获取值（适应新的数据结构）
              else if (r.fields) {
                const idField = r.fields[fieldNameToId['模板ID']]
                if (idField && Array.isArray(idField) && idField.length > 0) {
                  const recordId = idField[0].text || idField[0]
                  return recordId === templateId
                }
              }
              return false
            })
            console.log('找到的记录:', record)
            
            if (record) {
              await record.delete()
              ElMessage.success(t('templateDeletedSuccessfully'))
            }
          } catch (error2) {
            console.error('第二次尝试获取记录失败:', error2)
            ElMessage.error(t('failedToGetRecords'))
          }
        }
      } catch (error) {
        console.error('获取字段信息失败:', error)
        ElMessage.error(t('failedToGetFieldInfo'))
      }
    }
  } catch (error) {
    console.error('删除模板失败:', error)
    ElMessage.error(t('failedToDeleteTemplate'))
  }
}

onMounted(() => {
  loadTemplatesFromTable()
})

const showDesigner = () => {
  if (designerRef.value) {
    designerRef.value.clearCanvas()
  }
  designerVisible.value = true
}

const useTemplate = (template) => {
  // 先显示模板设计器，确保designerRef.value被初始化
  designerVisible.value = true
  
  // 延迟执行loadTemplate，确保designerRef.value已经被初始化
  setTimeout(() => {
    if (designerRef.value) {
      designerRef.value.loadTemplate(template)
    }
  }, 0)
}

const deleteTemplate = async (id) => {
  // 从多维表格中删除
  await deleteTemplateFromTable(id)
  
  // 从内存中删除
  const index = customTemplates.findIndex(t => t.id === id)
  if (index > -1) {
    customTemplates.splice(index, 1)
  }
}

const saveTemplate = () => {
  if (designerRef.value) {
    designerRef.value.save()
  }
}

const handleSaveTemplate = async (templateData) => {
  // 记录模板是否是新增的
  const isNewTemplate = !templateData.id
  
  // 保存到多维表格，并获取保存后的模板ID
  const savedTemplateId = await saveTemplateToTable(templateData)
  
  console.info('handleSaveTemplate', savedTemplateId, isNewTemplate)
  if (savedTemplateId) {
      // 更新内存中的模板数据
      if (isNewTemplate) {
        // 新增模板
        customTemplates.push({
          id: savedTemplateId,
          name: templateData.name || DEFAULT_TEMPLATE_NAME,
          pages: templateData.pages,
          tableId: templateData.tableId
        })
      } else {
        // 更新现有模板
        const index = customTemplates.findIndex(t => t.id === templateData.id)
        if (index > -1) {
          customTemplates[index] = {
            ...customTemplates[index],
            name: templateData.name || DEFAULT_TEMPLATE_NAME,
            pages: templateData.pages,
            tableId: templateData.tableId
          }
        }
      }
      designerVisible.value = false
    }
}

defineExpose({
  getTemplates: () => customTemplates,
  save: saveTemplate
})
</script>

<style scoped>
.template-manager {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header h3 {
  margin: 0;
}

.template-tabs {
  flex: 1;
  overflow-y: auto;
}

.template-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
  padding: 8px 0;
}

.template-item {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.3s;
}

.template-item:hover {
  border-color: #409eff;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.placeholder-item {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
  grid-column: 1 / -1;
  padding: 32px;
}

.placeholder-content {
  text-align: center;
  width: 100%;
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

.template-actions {
  padding: 8px;
  display: flex;
  gap: 8px;
  justify-content: center;
}

.empty-tip {
  grid-column: 1 / -1;
  text-align: center;
  padding: 40px;
  color: #909399;
}
</style>
