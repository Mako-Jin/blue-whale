// 商城语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 取数全打桩、夹具值一律英文：后端原样返回的商品名/渠道名若写成中文，
// 会被误判成界面写死中文。断言同时扫 textContent 与 placeholder/title/
// aria-label/alt——只扫文本会漏掉不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MallLayout } from './App';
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
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import * as mallApi from './api/mall';

const CJK = /[\u4e00-\u9fff]/;

// 页面里出现的每个接口都要给桩；缺一个就是运行期 TypeError，不是文案问题。
vi.mock('./api/mall', () => ({
  fetchMeta: vi.fn(),
  fetchCategoryTree: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  removeCategory: vi.fn(),
  pageProducts: vi.fn(),
  getProduct: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  changeProductStatus: vi.fn(),
  removeProduct: vi.fn(),
  pageStocks: vi.fn(),
  adjustStock: vi.fn(),
  pageChannels: vi.fn(),
  createChannel: vi.fn(),
  updateChannel: vi.fn(),
  changeChannelStatus: vi.fn(),
  fetchCart: vi.fn(),
  addCartItem: vi.fn(),
  updateCartQuantity: vi.fn(),
  removeCartItem: vi.fn(),
  selectCartItems: vi.fn(),
  previewOrder: vi.fn(),
  createOrder: vi.fn(),
  pageMyOrders: vi.fn(),
  pageOrders: vi.fn(),
  getOrder: vi.fn(),
  cancelOrder: vi.fn(),
  payOrder: vi.fn(),
  refundOrder: vi.fn(),
  completeOrder: vi.fn(),
  applyAfterSale: vi.fn(),
  uploadAfterSaleImage: vi.fn(),
  pageMyAfterSale: vi.fn(),
  pageAfterSaleAdmin: vi.fn(),
  getAfterSale: vi.fn(),
  cancelAfterSale: vi.fn(),
  approveAfterSale: vi.fn(),
  rejectAfterSale: vi.fn(),
  pageFreightTemplate: vi.fn(),
  getFreightTemplate: vi.fn(),
  createFreightTemplate: vi.fn(),
  updateFreightTemplate: vi.fn(),
  changeFreightTemplateStatus: vi.fn(),
  pageCoupon: vi.fn(),
  createCoupon: vi.fn(),
  updateCoupon: vi.fn(),
  changeCouponStatus: vi.fn(),
  claimCoupon: vi.fn(),
  pageMyCoupons: vi.fn(),
  listAvailableCoupons: vi.fn(),
  createShipment: vi.fn(),
  pageShipments: vi.fn(),
  getShipment: vi.fn(),
  listShipmentsByOrder: vi.fn(),
  deliverShipment: vi.fn(),
  cancelShipment: vi.fn(),
}));

/** 全部商城管理权限：菜单与按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:mall:category:list',
  'sys:mall:category:manage',
  'sys:mall:product:list',
  'sys:mall:product:manage',
  'sys:mall:product:publish',
  'sys:mall:stock:list',
  'sys:mall:stock:manage',
  'sys:mall:channel:list',
  'sys:mall:channel:manage',
  'sys:mall:cart:manage',
  'sys:mall:order:list',
  'sys:mall:order:manage',
  'sys:mall:order:cancel',
  'sys:mall:order:refund',
  'sys:mall:aftersale:apply',
  'sys:mall:aftersale:list',
  'sys:mall:aftersale:audit',
  'sys:mall:coupon:claim',
  'sys:mall:coupon:manage',
  'sys:mall:freight:list',
  'sys:mall:freight:manage',
  'sys:mall:shipment:list',
  'sys:mall:shipment:manage',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

const category = {
  id: 11,
  parentId: 0,
  categoryName: 'Electronics',
  categoryLevel: 1,
  sortNo: 1,
  status: 'ACTIVE',
  children: [],
};

const sku = {
  id: 21,
  skuCode: 'SKU-1001-BK',
  specJson: '{"Color":"Black"}',
  status: 'ACTIVE',
  sortNo: 1,
  prices: [{ priceType: 'RETAIL', price: 199 }],
  availableQty: 12,
  reservedQty: 2,
};

const product = {
  id: 31,
  spuCode: 'SP-1001',
  spuName: 'Noise cancelling headphones',
  categoryId: 11,
  categoryName: 'Electronics',
  brand: 'Acme',
  status: 'ON_SALE',
  updateTime: '2026-11-20T10:00:00',
};

const channel = {
  id: 41,
  channelCode: 'CH-RETAIL-01',
  channelName: 'Official retail store',
  mode: 'RETAIL',
  settlementType: 'ONLINE',
  currencyType: 'CASH',
  freightTemplateId: 51,
  status: 'ACTIVE',
  createTime: '2026-11-01T09:00:00',
};

const orderLine = {
  id: 61,
  spuName: 'Noise cancelling headphones',
  skuCode: 'SKU-1001-BK',
  specJson: '{"Color":"Black"}',
  priceType: 'RETAIL',
  unitPrice: 199,
  quantity: 2,
  amount: 398,
  netAmount: 398,
  shippedQuantity: 0,
  shippableQuantity: 2,
  refundedQuantity: 0,
  refundableQuantity: 2,
};

const order = {
  id: 71,
  orderNo: 'MO-1001',
  channelCode: 'CH-RETAIL-01',
  channelId: 41,
  mode: 'RETAIL',
  settlementType: 'ONLINE',
  status: 'PAID',
  totalAmount: 398,
  currencyType: 'CASH',
  totalQuantity: 2,
  createTime: '2026-11-20T12:00:00',
  buyerName: 'QA Buyer',
  shippedQuantity: 0,
  items: [orderLine],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  vi.mocked(mallApi.fetchCategoryTree).mockResolvedValue([category] as never);
  vi.mocked(mallApi.pageProducts).mockResolvedValue(page([product]) as never);
  vi.mocked(mallApi.getProduct).mockResolvedValue({
    ...product,
    detail: 'Great sound',
    images: [],
    skus: [sku],
  } as never);
  vi.mocked(mallApi.pageStocks).mockResolvedValue(
    page([
      {
        skuId: 21,
        skuCode: 'SKU-1001-BK',
        spuName: 'Noise cancelling headphones',
        specJson: '{"Color":"Black"}',
        spuStatus: 'ON_SALE',
        availableQty: 12,
        reservedQty: 2,
        totalQty: 14,
        updateTime: '2026-11-20T10:00:00',
      },
    ]) as never,
  );
  vi.mocked(mallApi.pageChannels).mockResolvedValue(page([channel]) as never);
  vi.mocked(mallApi.pageFreightTemplate).mockResolvedValue(
    page([
      {
        id: 51,
        templateName: 'Free over 99',
        chargeType: 'THRESHOLD',
        baseAmount: 12,
        freeThreshold: 99,
        status: 'ACTIVE',
        createTime: '2026-11-01T09:00:00',
      },
    ]) as never,
  );
  vi.mocked(mallApi.fetchCart).mockResolvedValue({
    channelId: 41,
    currencyType: 'CASH',
    items: [
      {
        id: 81,
        spuName: 'Noise cancelling headphones',
        specJson: '{"Color":"Black"}',
        unitPrice: 199,
        priceType: 'RETAIL',
        quantity: 1,
        amount: 199,
        available: true,
        availableQty: 12,
        selected: true,
      },
    ],
    totalQuantity: 1,
    selectedQuantity: 1,
    selectedAmount: 199,
  } as never);
  vi.mocked(mallApi.pageMyOrders).mockResolvedValue(page([order]) as never);
  vi.mocked(mallApi.pageOrders).mockResolvedValue(page([order]) as never);
  vi.mocked(mallApi.getOrder).mockResolvedValue(order as never);
  vi.mocked(mallApi.listShipmentsByOrder).mockResolvedValue([
    {
      id: 91,
      shipmentNo: 'SH-1001',
      orderNo: 'MO-1001',
      carrierCode: 'SF',
      carrierName: 'SF Express',
      trackingNo: 'SF123456',
      totalQuantity: 2,
      status: 'SHIPPED',
      shippedTime: '2026-11-21T09:00:00',
    },
  ] as never);
  vi.mocked(mallApi.pageAfterSaleAdmin).mockResolvedValue(
    page([
      {
        id: 101,
        afterSaleNo: 'AS-1001',
        orderNo: 'MO-1001',
        type: 'REFUND_ONLY',
        refundAmount: 199,
        status: 'CREATED',
        reason: 'Quality issue',
        createTime: '2026-11-22T10:00:00',
        auditUserName: 'QA Reviewer',
        items: [],
      },
    ]) as never,
  );
  vi.mocked(mallApi.pageMyAfterSale).mockResolvedValue(page([]) as never);
  vi.mocked(mallApi.getAfterSale).mockResolvedValue({
    id: 101,
    afterSaleNo: 'AS-1001',
    orderNo: 'MO-1001',
    type: 'REFUND_ONLY',
    refundAmount: 199,
    status: 'CREATED',
    reason: 'Quality issue',
    createTime: '2026-11-22T10:00:00',
    auditUserName: 'QA Reviewer',
    items: [],
  } as never);
  vi.mocked(mallApi.pageCoupon).mockResolvedValue(
    page([
      {
        id: 111,
        couponCode: 'C-NEW-100-20',
        couponName: '20 off over 100',
        couponType: 'FULL_REDUCTION',
        thresholdAmount: 100,
        faceAmount: 20,
        totalQty: 100,
        issuedQty: 5,
        perUserLimit: 1,
        validFrom: '2026-11-01T00:00:00',
        validTo: '2026-12-01T00:00:00',
        status: 'ACTIVE',
      },
    ]) as never,
  );
  vi.mocked(mallApi.pageMyCoupons).mockResolvedValue(
    page([
      {
        id: 121,
        couponName: '20 off over 100',
        thresholdAmount: 100,
        validFrom: '2026-11-01T00:00:00',
        validTo: '2026-12-01T00:00:00',
        status: 'UNUSED',
      },
    ]) as never,
  );
  vi.mocked(mallApi.pageShipments).mockResolvedValue(
    page([
      {
        id: 91,
        shipmentNo: 'SH-1001',
        orderNo: 'MO-1001',
        orderId: 71,
        carrierCode: 'SF',
        carrierName: 'SF Express',
        trackingNo: 'SF123456',
        totalQuantity: 2,
        itemCount: 1,
        status: 'SHIPPED',
        shippedTime: '2026-11-21T09:00:00',
      },
    ]) as never,
  );
  vi.mocked(mallApi.getShipment).mockResolvedValue({
    id: 91,
    shipmentNo: 'SH-1001',
    orderNo: 'MO-1001',
    carrierName: 'SF Express',
    trackingNo: 'SF123456',
    status: 'SHIPPED',
    shippedTime: '2026-11-21T09:00:00',
    items: [],
  } as never);
});

/** 语言切换按钮：文案保持英文，避免测试控件自身把零中文断言染红 */
function LangSwitch() {
  const { language, setLanguage } = useI18n();
  return (
    <button
      type="button"
      data-testid="lang-switch"
      onClick={() => setLanguage(language === 'en-US' ? 'zh-CN' : 'en-US')}
    >
      Switch language
    </button>
  );
}

/** 逐页渲染：把页面挂到带初始路由的 MemoryRouter，详情页带上 id 参数 */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={pattern} element={element} />
            </Routes>
          </MemoryRouter>
        </AntdApp>
      </LocaleProvider>
    </Provider>,
  );
}

/** 断言整页（含属性）零中文 */
function expectNoChinese(): void {
  expect(document.body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  document.body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

describe('whale-mall 语言回归', () => {
  const pages: Array<[string, string, string, ReactNode]> = [
    ['/category', '/category', 'Mall categories', <CategoryPage />],
    ['/product', '/product', 'Mall products', <ProductPage />],
    ['/product/31', '/product/:id', 'Product details', <ProductDetailPage />],
    ['/stock', '/stock', 'Mall inventory', <StockPage />],
    ['/channel', '/channel', 'Mall channels', <ChannelPage />],
    ['/cart', '/cart', 'Cart', <CartPage />],
    ['/order', '/order', 'Mall orders', <OrderPage />],
    ['/order/71', '/order/:id', 'MO-1001', <OrderDetailPage />],
    ['/aftersale', '/aftersale', 'After-sales', <AfterSalePage />],
    ['/coupon', '/coupon', 'Coupons', <CouponPage />],
    ['/freight', '/freight', 'Freight templates', <FreightTemplatePage />],
    ['/shipment', '/shipment', 'Shipments', <ShipmentPage />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/category', <CategoryPage />);
    expect(await screen.findByText('商城类目')).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：我的券页签', async () => {
    renderPage('/coupon', <CouponPage />);
    fireEvent.click(await screen.findByText('My coupons'));
    expect(await screen.findByText('Redeemed order')).toBeTruthy();
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    render(
      <Provider>
        <LocaleProvider>
          <AntdApp>
            <LangSwitch />
            <MemoryRouter initialEntries={['/category']}>
              <MallLayout />
            </MemoryRouter>
          </AntdApp>
        </LocaleProvider>
      </Provider>,
    );
    expect(await screen.findByText('Categories')).toBeTruthy();
    expect(screen.getByText('Shipments')).toBeTruthy();
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('类目管理')).toBeTruthy();
    expect(screen.getByText('发货管理')).toBeTruthy();
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderPage('/stock', <StockPage />);
    expect(await screen.findByText('Mall inventory')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('商城库存')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Mall inventory')).toBeTruthy();
  });
});
