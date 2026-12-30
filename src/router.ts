import { createRouter, createWebHashHistory } from 'vue-router'
import { useStore } from './store/index'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: () => import('./views/LandingView.vue') },
    { path: '/design', component: () => import('./views/DesignView.vue') },
    { path: '/order', component: () => import('./views/OrderView.vue'), meta: { requiresDesign: true } },
    { path: '/payment', component: () => import('./views/PaymentView.vue'), meta: { requiresOrder: true } },
    { path: '/tracking/:orderId?', component: () => import('./views/TrackingView.vue') },
    { path: '/confirm/:orderId', redirect: to => `/tracking/${to.params.orderId}` }, // enlaces antiguos
    { path: '/admin/login', component: () => import('./views/admin/AdminLoginView.vue') },
    {
      path: '/admin',
      component: () => import('./views/admin/AdminLayout.vue'),
      meta: { requiresAdmin: true },
      children: [
        { path: '', component: () => import('./views/admin/AdminDashView.vue') },
        { path: 'orders', component: () => import('./views/admin/AdminOrdersView.vue') },
        { path: 'catalog', component: () => import('./views/admin/AdminCatalogView.vue') },
        { path: 'landing', component: () => import('./views/admin/AdminLandingView.vue') },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const store = useStore()
  store.restoreAdminSession()
  if (to.meta.requiresAdmin && !store.isAdmin) return '/admin/login'
  if (to.meta.requiresDesign && store.designs.some(d => !d.config.placedImages.length && !d.config.popularDesignId)) return '/design'
  if (to.meta.requiresOrder && !store.delivery.recipientName) return '/order'
})

export default router
