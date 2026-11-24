// 应用外壳：标签标题、页头与侧边菜单。
// 菜单项在 App.tsx 里只存词条键，渲染时现翻，避免切语言后菜单还是旧语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const shellMessages = defineMessages(
  {
    'shell.appTitle': 'Whale Mall - 商城',
    'shell.tagline': '一套内核兼容零售 / 经销订货 / 员工福利',
    'menu.category': '类目管理',
    'menu.product': '商品管理',
    'menu.stock': '库存管理',
    'menu.channel': '渠道管理',
    'menu.cart': '购物车',
    'menu.order': '订单管理',
    'menu.aftersale': '售后单',
    'menu.coupon': '优惠券',
    'menu.freight': '运费模板',
    'menu.shipment': '发货管理',
  },
  {
    'shell.appTitle': 'Whale Mall',
    'shell.tagline': 'One core for retail, dealer ordering and employee benefits',
    'menu.category': 'Categories',
    'menu.product': 'Products',
    'menu.stock': 'Inventory',
    'menu.channel': 'Channels',
    'menu.cart': 'Cart',
    'menu.order': 'Orders',
    'menu.aftersale': 'After-sales',
    'menu.coupon': 'Coupons',
    'menu.freight': 'Freight templates',
    'menu.shipment': 'Shipments',
  },
);
