import RemoteLoader, { createWithRemoteLoader } from '@kne/remote-loader';
import AppChildrenRouter from '@kne/app-children-router';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import loadable from '@loadable/component';
import { Spin } from 'antd';
import withLocale from './withLocale';
import { useIntl } from '@kne/react-intl';
import { useGlobalContext } from '@kne/global-context';
import RightOptions from './RightOptions';
import './index.scss';
import '@kne/react-box/dist/index.css';

const pageLoading = <Spin style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)' }} />;

const AdminBlog = loadable(() => import('@components/AdminBlog'), { fallback: pageLoading });
const AdminDocument = loadable(() => import('@components/AdminDocument'), { fallback: pageLoading });
const AdminDevManagement = loadable(() => import('@components/AdminDevManagement'), { fallback: pageLoading });
const AdminRemoteComponent = loadable(() => import('@components/AdminRemoteComponent'), { fallback: pageLoading });
const AdminNpmPackage = loadable(() => import('@components/AdminNpmPackage'), { fallback: pageLoading });
const TenantPortal = loadable(() => import('@components/TenantPortal'), { fallback: pageLoading });
// 免登录一次性确认短链页：放在认证布局之外，token 验签即身份
const FlowConfirmPage = loadable(() => import('@components/FlowConfirmPage'), { fallback: pageLoading });

const PlatformRedirect = ({ base, segment }) => {
  const { pathname, search, hash } = useLocation();
  const marker = `${base}/${segment}`;
  const rest = pathname.startsWith(marker) ? pathname.slice(marker.length) : '';
  return <Navigate to={`${base}/platform/${segment}${rest}${search}${hash}`} replace />;
};

const AdminApp = ({ AdminLayout, baseUrl, formatMessage }) => {
  const adminBaseUrl = `${baseUrl}/admin`;
  return (
    <AdminLayout
      baseUrl={adminBaseUrl}
      defaultTitle="Developer Document"
      indexPath="setting"
      mcpServerName="developer-document"
      navigation={{
        showIndex: false,
        rightOptions: <RightOptions />,
        list: [
          {
            key: 'npm-package',
            title: formatMessage({ id: 'app.adminNav.npmPackage' }),
            path: `${adminBaseUrl}/npm-package`
          },
          {
            key: 'remote-component',
            title: formatMessage({ id: 'app.adminNav.remoteComponent' }),
            path: `${adminBaseUrl}/remote-component`
          },
          {
            key: 'blog',
            title: formatMessage({ id: 'app.adminNav.blog' }),
            path: `${adminBaseUrl}/blog`
          },
          {
            key: 'document',
            title: formatMessage({ id: 'app.adminNav.document' }),
            path: `${adminBaseUrl}/document`
          },
          {
            key: 'dev-management',
            title: formatMessage({ id: 'app.adminNav.devManagement' }),
            path: `${adminBaseUrl}/dev-management`
          },
          {
            key: 'task',
            title: formatMessage({ id: 'app.adminNav.task' }),
            path: `${adminBaseUrl}/task`
          },
          {
            key: 'tenant',
            title: formatMessage({ id: 'app.adminNav.tenant' }),
            path: `${adminBaseUrl}/tenant`
          },
          {
            key: 'setting',
            title: formatMessage({ id: 'app.adminNav.setting' }),
            path: `${adminBaseUrl}/setting`
          }
        ]
      }}
      list={[
        { path: 'blog/*', element: <AdminBlog baseUrl={adminBaseUrl} /> },
        { path: 'document/*', element: <AdminDocument baseUrl={adminBaseUrl} /> },
        { path: 'dev-management/*', element: <AdminDevManagement baseUrl={adminBaseUrl} /> },
        { path: 'remote-component/*', element: <AdminRemoteComponent baseUrl={adminBaseUrl} /> },
        { path: 'npm-package/*', element: <AdminNpmPackage baseUrl={adminBaseUrl} /> },
        { path: 'task/*', element: <RemoteLoader key="task" module="components-admin:Task" baseUrl={adminBaseUrl} /> },
        { path: 'tenant/*', element: <RemoteLoader key="tenant" module="components-admin:TenantAdmin" baseUrl={adminBaseUrl} /> },
        { path: 'setting/*', element: <RemoteLoader key="setting" module="developer-document:Setting" baseUrl={`${adminBaseUrl}/setting`} /> },
        { path: 'file', element: <PlatformRedirect base={adminBaseUrl} segment="file" /> },
        { path: 'file/*', element: <PlatformRedirect base={adminBaseUrl} segment="file" /> },
        { path: 'signature', element: <PlatformRedirect base={adminBaseUrl} segment="signature" /> },
        { path: 'signature/*', element: <PlatformRedirect base={adminBaseUrl} segment="signature" /> },
        { path: 'oidc', element: <PlatformRedirect base={adminBaseUrl} segment="oidc" /> },
        { path: 'oidc/*', element: <PlatformRedirect base={adminBaseUrl} segment="oidc" /> },
        { path: 'app-manager', element: <PlatformRedirect base={adminBaseUrl} segment="app-manager" /> },
        { path: 'app-manager/*', element: <PlatformRedirect base={adminBaseUrl} segment="app-manager" /> }
      ]}
    />
  );
};

const Blog = ({ baseUrl }) => {
  return (
    <AppChildrenRouter
      errorPage
      notFoundPage
      baseUrl={baseUrl}
      list={[
        {
          index: true,
          loader: () => import('@components/Blog/List')
        },
        {
          path: 'detail',
          loader: () => import('@components/Blog/Detail')
        }
      ]}
    />
  );
};

const Document = ({ baseUrl }) => {
  return (
    <AppChildrenRouter
      errorPage
      notFoundPage
      baseUrl={baseUrl}
      list={[
        {
          index: true,
          loader: () => import('@components/Document/List')
        },
        {
          path: 'detail',
          loader: () => import('@components/Document/Detail')
        }
      ]}
    />
  );
};

const RemoteComponent = ({ baseUrl }) => {
  return (
    <AppChildrenRouter
      errorPage
      notFoundPage
      baseUrl={baseUrl}
      list={[
        {
          index: true,
          loader: () => import('@components/RemoteComponent/List')
        },
        {
          path: 'detail',
          loader: () => import('@components/RemoteComponent/Detail')
        }
      ]}
    />
  );
};

const NpmPackage = ({ baseUrl }) => {
  return (
    <AppChildrenRouter
      errorPage
      notFoundPage
      baseUrl={baseUrl}
      list={[
        {
          index: true,
          loader: () => import('@components/NpmPackage/List')
        },
        {
          path: 'detail',
          loader: () => import('@components/NpmPackage/Detail')
        }
      ]}
    />
  );
};

const DefaultLocaleHandler = createWithRemoteLoader({
  modules: ['components-core:Global@usePreset']
})(({ remoteModules }) => {
  const [usePreset] = remoteModules;
  const { setting } = usePreset();
  const { locale: currentLocale } = useIntl();
  const { setGlobalValue } = useGlobalContext();
  const [searchParams] = useSearchParams();
  const lang = searchParams.get('language');
  const initializedRef = useRef(false);

  useEffect(() => {
    const selected = setting?.advanced?.languages?.selected;
    const defaultLang = setting?.advanced?.languages?.default;

    if (lang === 'en' || lang === 'en-US') {
      if (currentLocale !== 'en-US') {
        setGlobalValue('locale', 'en-US');
      }
      initializedRef.current = true;
      return;
    }
    if (lang === 'zh' || lang === 'zh-CN') {
      if (currentLocale !== 'zh-CN') {
        setGlobalValue('locale', 'zh-CN');
      }
      initializedRef.current = true;
      return;
    }

    if (initializedRef.current) return;

    if (selected && selected.length > 0) {
      if (!selected.includes(currentLocale)) {
        const target = defaultLang || selected[0];
        if (target !== currentLocale) {
          setGlobalValue('locale', target);
        }
      }
    } else {
      if (currentLocale !== 'zh-CN') {
        setGlobalValue('locale', 'zh-CN');
      }
    }
    initializedRef.current = true;
  }, [lang, setting]);

  return null;
});

const toSameOriginPath = value => {
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : '/';
  } catch (e) {
    return '/';
  }
};

// 站内「去登录」按钮与 UserTool 的退出登录都会跳到 /account/login：未登录时发起 OIDC 登录，已登录时退出 IdP 会话
const OidcLoginBridge = createWithRemoteLoader({
  modules: ['components-core:Global@usePreset']
})(({ remoteModules }) => {
  const [usePreset] = remoteModules;
  const { oidc } = usePreset();
  const [searchParams] = useSearchParams();
  const referer = searchParams.get('referer');

  useEffect(() => {
    if (oidc.isAuthenticated()) {
      oidc.logout();
      return;
    }
    oidc.login({ returnTo: referer ? toSameOriginPath(referer) : '/' });
  }, [oidc, referer]);

  return pageLoading;
});

const AdminFooter = () => {
  const { formatMessage } = useIntl();
  const location = useLocation();
  const currentYear = new Date().getFullYear();
  const shouldShowFooter = !(
    location.pathname.startsWith('/account') ||
    location.pathname.startsWith('/oidc-') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/tenant') ||
    location.pathname === '/remote-components/detail' ||
    location.pathname.startsWith('/share')
  );

  if (!shouldShowFooter) {
    return null;
  }

  return (
    <footer className="global-page-footer">
      <div className="global-page-footer__inner">
        <div className="global-page-footer__brand">
          <div className="global-page-footer__title">Developer Document</div>
          <div className="global-page-footer__desc">{formatMessage({ id: 'app.footer.desc' })}</div>
        </div>
        <div className="global-page-footer__meta">© {currentYear} Developer Document. All rights reserved.</div>
      </div>
    </footer>
  );
};

const AppInner = withLocale(({ Layout, AfterUserLoginLayout, AdminLayout, OidcAuthenticate, oidc, appManagerEnabled }) => {
  const { formatMessage } = useIntl();
  const baseUrl = '';

  return (
    <div className="app-shell">
      <div className="app-shell__main">
        <DefaultLocaleHandler />
        <AppChildrenRouter
          notFoundPage
          errorPage
          baseUrl={baseUrl}
          list={[
            {
              path: 'oidc-interaction',
              element: <RemoteLoader module="components-admin:Oidc@Interaction" className="login-container" systemName="Developer Document" forgetUrl={`${baseUrl}/account/forget`} allowLanguageSwitch={false} />
            },
            {
              path: 'oidc-callback',
              element: <RemoteLoader module="components-admin:Oidc@Callback" systemName="Developer Document" />
            },
            {
              path: 'account/login',
              element: <OidcLoginBridge />
            },
            {
              path: 'account/*',
              element: <RemoteLoader module="components-admin:Account" baseUrl={baseUrl + '/account'} className="login-container" systemName="Developer Document" registerOpen={false} allowLanguageSwitch={false} />
            },
            {
              path: 'admin/initAdmin',
              element: (
                <OidcAuthenticate>
                  <AppChildrenRouter
                    errorPage
                    notFoundPage
                    element={<AfterUserLoginLayout />}
                    list={[
                      {
                        index: true,
                        element: <RemoteLoader module="components-admin:Admin@InitAdmin" />
                      }
                    ]}
                  />
                </OidcAuthenticate>
              )
            },
            {
              path: 'join-tenant',
              element: (
                <OidcAuthenticate>
                  <AppChildrenRouter
                    errorPage
                    notFoundPage
                    element={<AfterUserLoginLayout />}
                    list={[
                      {
                        index: true,
                        element: <RemoteLoader module="components-admin:Tenant@JoinInvitation" baseUrl={baseUrl} />
                      }
                    ]}
                  />
                </OidcAuthenticate>
              )
            },
            {
              path: 'login-tenant',
              element: (
                <OidcAuthenticate>
                  <AppChildrenRouter
                    errorPage
                    notFoundPage
                    element={<AfterUserLoginLayout />}
                    list={[
                      {
                        index: true,
                        element: <RemoteLoader module="components-admin:Tenant@LoginTenant" tenantPath={`${baseUrl}/tenant`} />
                      }
                    ]}
                  />
                </OidcAuthenticate>
              )
            },
            {
              path: 'tenant/*',
              element: (
                <OidcAuthenticate>
                  <TenantPortal baseUrl={`${baseUrl}/tenant`} />
                </OidcAuthenticate>
              )
            },
            {
              path: 'admin/*',
              element: (
                <OidcAuthenticate>
                  <AdminApp AdminLayout={AdminLayout} baseUrl={baseUrl} formatMessage={formatMessage} />
                </OidcAuthenticate>
              )
            },
            {
              // 免登录：此条目与 account/*、share 同级，不被 OidcAuthenticate 包裹，也不进入后台 Layout
              path: 'flow-confirm/:token',
              element: <FlowConfirmPage />
            },
            {
              path: 'share',
              loader: () => import('@pages/Share')
            }
          ]}
        >
          <AppChildrenRouter
            notFoundPage
            errorPage
            baseUrl={baseUrl}
            element={
              <Layout
                login={() => oidc.login()}
                navigation={{
                  defaultTitle: 'Developer Document',
                  rightOptions: <RightOptions />,
                  list: [
                    {
                      key: 'npm-packages',
                      title: formatMessage({ id: 'app.nav.npmPackages' }),
                      path: '/npm-packages'
                    },
                    {
                      key: 'remote-components',
                      title: formatMessage({ id: 'app.nav.remoteComponents' }),
                      path: '/remote-components'
                    },
                    {
                      key: 'blog',
                      title: formatMessage({ id: 'app.nav.blog' }),
                      path: '/blog'
                    },
                    {
                      key: 'documents',
                      title: formatMessage({ id: 'app.nav.documents' }),
                      path: '/documents'
                    },
                    appManagerEnabled && {
                      key: 'apps',
                      title: formatMessage({ id: 'app.nav.apps' }),
                      path: '/apps'
                    },
                    {
                      key: 'about',
                      title: formatMessage({ id: 'app.nav.about' }),
                      path: '/about'
                    }
                  ].filter(Boolean)
                }}
              />
            }
            list={[
              {
                index: true,
                loader: () => import('@pages/Home')
              },
              {
                path: 'about',
                loader: () => import('@pages/About')
              },
              {
                path: 'blog/*',
                element: <Blog baseUrl={baseUrl + '/blog'} />
              },
              {
                path: 'documents/*',
                element: <Document baseUrl={baseUrl + '/documents'} />
              },
              {
                path: 'remote-components/*',
                element: <RemoteComponent baseUrl={baseUrl + '/remote-components'} />
              },
              {
                path: 'npm-packages/*',
                element: <NpmPackage baseUrl={baseUrl + '/npm-packages'} />
              },
              appManagerEnabled && {
                path: 'apps',
                loader: () => import('@components/AppCenter')
              }
            ].filter(Boolean)}
          />
        </AppChildrenRouter>
      </div>
      <AdminFooter />
    </div>
  );
});

const App = createWithRemoteLoader({
  modules: ['components-core:Global', 'components-admin:Authenticate@Layout', 'components-admin:Authenticate@AfterUserLoginLayout', 'components-admin:Admin@AdminLayout', 'components-admin:Oidc@OidcAuthenticate']
})(({ remoteModules, globalPreset }) => {
  const [Global, Layout, AfterUserLoginLayout, AdminLayout, OidcAuthenticate] = remoteModules;
  return (
    <Global preset={globalPreset} themeToken={globalPreset.themeToken}>
      <AppInner
        Layout={Layout}
        AfterUserLoginLayout={AfterUserLoginLayout}
        AdminLayout={AdminLayout}
        OidcAuthenticate={OidcAuthenticate}
        oidc={globalPreset.oidc}
        appManagerEnabled={Boolean(globalPreset.setting?.capabilities?.appManager)}
      />
    </Global>
  );
});

export default App;
