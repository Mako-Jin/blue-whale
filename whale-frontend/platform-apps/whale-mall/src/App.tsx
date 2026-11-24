// 商城子应用根组件：类目 / 商品 / 库存 / 渠道 / 购物车 / 订单，菜单按权限码过滤
import { useMemo } from 'react';
import { Layout, Menu, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import CategoryPage from './pages/category';
import ProductPage from './pages/product';
import ProductDetailPage from './pages/product/detail';
import StockPage from './pages/stock';
import ChannelPage from './pages/channel';
import CartPage from './pages/cart';
import OrderPage from './pages/order';
import OrderDetailPage from './pages/order/detail';
import AfterSalePage from './pages/aftersale';
import CouponPage from './pages/coupon';
import FreightTemplatePage from './pages/freight';
import ShipmentPage from './pages/shipment';
import { hasPermission } from './utils/permission';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

const { Header, Content, Sider } = Layout;

/** 菜单项：permission 为空表示登录即可见；labelKey 在渲染时现翻 */
const MENU_ITEMS: { key: string; labelKey: MessageKey; permission?: string }[] = [
  { key: '/category', labelKey: 'menu.category', permission: 'sys:mall:category:list' },
  { key: '/product', labelKey: 'menu.product', permission: 'sys:mall:product:list' },
  { key: '/stock', labelKey: 'menu.stock', permission: 'sys:mall:stock:list' },
  { key: '/channel', labelKey: 'menu.channel', permission: 'sys:mall:channel:list' },
  { key: '/cart', labelKey: 'menu.cart', permission: 'sys:mall:cart:manage' },
  { key: '/order', labelKey: 'menu.order', permission: 'sys:mall:order:list' },
  { key: '/aftersale', labelKey: 'menu.aftersale', permission: 'sys:mall:aftersale:apply' },
  { key: '/coupon', labelKey: 'menu.coupon', permission: 'sys:mall:coupon:claim' },
  { key: '/freight', labelKey: 'menu.freight', permission: 'sys:mall:freight:list' },
  { key: '/shipment', labelKey: 'menu.shipment', permission: 'sys:mall:shipment:list' },
];

/**
 * 解析当前选中菜单：详情页归并到列表菜单。
 *
 * @param pathname 当前路径
 * @returns 选中的菜单 key
 */
function resolveSelectedKey(pathname: string): string {
  if (pathname.startsWith('/product')) {
    return '/product';
  }
  if (pathname.startsWith('/order')) {
    return '/order';
  }
  return pathname;
}

/**
 * 应用外壳（含菜单与路由）。
 *
 * <p>菜单可见性在渲染时读权限，不在模块级算一次——登录后权限刷新、
 * 测试里改夹具都不需要重新加载整个模块。</p>
 */
export function MallLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  const visibleItems = useMemo(
    () => MENU_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)),
    [],
  );
  /** 兜底首页：第一个有权限的菜单（避免无权限账号进来看到 403 空白） */
  const homePath = visibleItems[0]?.key ?? '/category';

  const menuItems: MenuProps['items'] = visibleItems.map(({ key, labelKey }) => ({
    key,
    label: t(labelKey),
  }));

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Header style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{t('shell.appTitle')}</span>
        <Typography.Text style={{ color: 'rgba(255,255,255,0.65)', marginLeft: 12 }}>
          {t('shell.tagline')}
        </Typography.Text>
      </Header>
      <Layout>
        <Sider width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[resolveSelectedKey(location.pathname)]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
          />
        </Sider>
        <Content style={{ padding: 16, background: '#f5f6f8' }}>
          <Routes>
            <Route path="/category" element={<CategoryPage />} />
            <Route path="/product" element={<ProductPage />} />
            <Route path="/product/:id" element={<ProductDetailPage />} />
            <Route path="/stock" element={<StockPage />} />
            <Route path="/channel" element={<ChannelPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/order" element={<OrderPage />} />
            <Route path="/order/:id" element={<OrderDetailPage />} />
            <Route path="/aftersale" element={<AfterSalePage />} />
            <Route path="/shipment" element={<ShipmentPage />} />
            <Route path="/coupon" element={<CouponPage />} />
            <Route path="/freight" element={<FreightTemplatePage />} />
            <Route path="*" element={<Navigate to={homePath} replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/mall">
      <MallLayout />
    </BrowserRouter>
  );
}
