import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Space,
  Popconfirm,
  Image,
  Upload,
  Switch,
  Tag,
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  UploadOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';
import { useMediaQuery } from 'react-responsive';
import { upiDetailsAPI } from '../api/upiDetails';
import { uploadAPI } from '../api/upload';
import { API_BASE_URL } from '../api/config';

const resolveImageUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const UpiDetails = () => {
  const [upiList, setUpiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [form] = Form.useForm();
  const isMobile = useMediaQuery({ maxWidth: 1024 });

  useEffect(() => {
    fetchUpiDetails();
  }, []);

  const fetchUpiDetails = async () => {
    setLoading(true);
    try {
      const response = await upiDetailsAPI.getAll();
      if (response.success) {
        setUpiList(response.data || []);
      } else {
        toast.error(response.message || 'Failed to fetch UPI details');
      }
    } catch (error) {
      console.error('Error fetching UPI details:', error);
      toast.error('Failed to fetch UPI details');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values) => {
    try {
      const payload = {
        label: values.label?.trim() || '',
        upiId: values.upiId.trim(),
        qrCode: qrCodeUrl || values.qrCode?.trim() || '',
        isActive: values.isActive ?? true,
      };

      const response = editingItem
        ? await upiDetailsAPI.update(editingItem.id, payload)
        : await upiDetailsAPI.create(payload);

      if (response.success) {
        toast.success(
          editingItem
            ? 'UPI detail updated successfully!'
            : 'UPI detail added successfully!'
        );
        fetchUpiDetails();
        handleCancel();
      } else {
        toast.error(response.message || 'Failed to save UPI detail');
      }
    } catch (error) {
      console.error('Error saving UPI detail:', error);
      toast.error('Failed to save UPI detail');
    }
  };

  const handleUpload = async (file) => {
    setUploading(true);
    const uploadPromise = uploadAPI.uploadImage(file);

    toast.promise(uploadPromise, {
      loading: 'Uploading QR image...',
      success: 'QR image uploaded!',
      error: (err) => err.message || 'Upload failed!',
    });

    try {
      const uploadResult = await uploadPromise;
      const uploadedPath = uploadResult.filename
        ? `/uploads/${uploadResult.filename}`
        : uploadResult.url;
      setQrCodeUrl(uploadedPath);
      form.setFieldsValue({ qrCode: uploadedPath });
    } catch (error) {
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
    }
    return false;
  };

  const beforeUpload = (file) => {
    const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
    if (!isJpgOrPng) {
      toast.error('You can only upload JPG/PNG file!');
      return Upload.LIST_IGNORE;
    }
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isLt2M) {
      toast.error('Image must be smaller than 2MB!');
      return Upload.LIST_IGNORE;
    }
    return true;
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setQrCodeUrl('');
    form.resetFields();
    form.setFieldsValue({ isActive: true });
    setIsModalOpen(true);
  };

  const handleEdit = (record) => {
    setEditingItem(record);
    setQrCodeUrl(record.qrCode || '');
    form.setFieldsValue({
      label: record.label || '',
      upiId: record.upiId,
      qrCode: record.qrCode || '',
      isActive: record.isActive,
    });
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (record, checked) => {
    try {
      const response = await upiDetailsAPI.update(record.id, { isActive: checked });
      if (response.success) {
        toast.success(`UPI detail ${checked ? 'activated' : 'deactivated'}`);
        fetchUpiDetails();
      } else {
        toast.error(response.message || 'Failed to update status');
      }
    } catch (error) {
      console.error('Error toggling status:', error);
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (id) => {
    try {
      const response = await upiDetailsAPI.delete(id);
      if (response.success) {
        toast.success('UPI detail deleted');
        fetchUpiDetails();
      } else {
        toast.error(response.message || 'Failed to delete UPI detail');
      }
    } catch (error) {
      console.error('Error deleting UPI detail:', error);
      toast.error('Failed to delete UPI detail');
    }
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setQrCodeUrl('');
    form.resetFields();
  };

  const columns = [
    {
      title: 'S.No',
      key: 'sno',
      width: 70,
      render: (_, __, index) => index + 1,
    },
    {
      title: 'Label',
      dataIndex: 'label',
      key: 'label',
      render: (label) => label || 'UPI Account',
    },
    {
      title: 'UPI ID',
      dataIndex: 'upiId',
      key: 'upiId',
      render: (upiId) => <strong>{upiId}</strong>,
    },
    {
      title: 'QR Code',
      dataIndex: 'qrCode',
      key: 'qrCode',
      render: (qrCode, record) =>
        qrCode ? (
          <Image
            width={56}
            height={56}
            src={resolveImageUrl(qrCode)}
            alt={record.upiId}
            style={{ objectFit: 'contain', borderRadius: 4, border: '1px solid #f0f0f0' }}
          />
        ) : (
          <Tag>No QR</Tag>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive, record) => (
        <Space>
          <Switch
            checked={isActive}
            onChange={(checked) => handleToggleStatus(record, checked)}
            size="small"
          />
          <Tag color={isActive ? 'green' : 'default'}>
            {isActive ? 'Active' : 'Inactive'}
          </Tag>
        </Space>
      ),
    },
    {
      title: 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => new Date(date).toLocaleDateString(),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button
            type="primary"
            icon={<EditOutlined />}
            size="small"
            onClick={() => handleEdit(record)}
          >
            Edit
          </Button>
          <Popconfirm
            title="Delete UPI detail?"
            description="Are you sure you want to delete this UPI detail?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="primary" danger icon={<DeleteOutlined />} size="small">
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? 12 : 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <QrcodeOutlined /> UPI Details
        </h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenAdd}>
          Add UPI Detail
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={upiList}
        rowKey="id"
        loading={loading}
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingItem ? 'Edit UPI Detail' : 'Add UPI Detail'}
        open={isModalOpen}
        onCancel={handleCancel}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ isActive: true }}
        >
          <Form.Item
            label="Label (Optional)"
            name="label"
          >
            <Input placeholder="e.g., Primary GPay / PhonePe" />
          </Form.Item>

          <Form.Item
            label="UPI ID"
            name="upiId"
            rules={[{ required: true, message: 'Please enter UPI ID!' }]}
          >
            <Input placeholder="e.g., gpay-12193926399@okbizaxis" />
          </Form.Item>

          <Form.Item label="QR Code Image">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Upload
                beforeUpload={beforeUpload}
                customRequest={({ file }) => handleUpload(file)}
                showUploadList={false}
              >
                <Button icon={<UploadOutlined />} loading={uploading}>
                  Upload QR Image
                </Button>
              </Upload>
              {qrCodeUrl && (
                <Image
                  width={140}
                  src={resolveImageUrl(qrCodeUrl)}
                  alt="UPI QR Preview"
                  style={{ borderRadius: 8, border: '1px solid #eee', marginTop: 8 }}
                />
              )}
            </Space>
          </Form.Item>

          <Form.Item label="Or QR Code URL (Optional)" name="qrCode">
            <Input
              placeholder="/uploads/qr.png or https://..."
              onChange={(e) => setQrCodeUrl(e.target.value)}
            />
          </Form.Item>

          <Form.Item label="Active" name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleCancel}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={uploading}>
                {editingItem ? 'Update' : 'Add'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UpiDetails;
