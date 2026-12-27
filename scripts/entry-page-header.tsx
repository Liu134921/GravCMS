import { useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import ArrowLeft02 from '@hugeicons/core-free-icons/ArrowLeft02Icon'
import { RepositoryPageHeader } from '#/components/repository-page-header'
import { RepositoryBreadcrumb } from '#/components/repository-breadcrumb'
import { Button } from '#/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import type { EntryBreadcrumbSegment } from './entry-breadcrumb'
import type { ReactNode } from 'react'

export function EntryPageHeader({
  actions,
  locale,
  collectionHref,
  backHref,
  dirty = false,
  saving = false,
  onSave,
  segments,
  status,
}: {
  actions: ReactNode
  locale?: string
  collectionHref?: string
  backHref?: string
  dirty?: boolean
  saving?: boolean
  onSave?: () => void
  segments: readonly EntryBreadcrumbSegment[]
  status?: ReactNode
}) {
  const router = useRouter()
  const [leaveOpen, setLeaveOpen] = useState(false)
  const target = backHref ?? collectionHref

  function leave() {
    if (!target) return
    void router.navigate({ href: target, replace: true })
  }

  function handleBack() {
    if (!target) return
    if (dirty && onSave) {
      setLeaveOpen(true)
      return
    }
    leave()
  }

  return (
    <>
      <RepositoryPageHeader
        actions={
          <div className="flex items-center gap-1 md:gap-2">
            {status}
            {actions}
          </div>
        }
      >
        <div className="flex min-w-0 items-center gap-1 md:gap-2">
          {target ? (
            <Button
              aria-label="返回"
              className="entry-mobile-back -ml-1 size-8 shrink-0 p-0 md:hidden"
              onClick={handleBack}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon
                aria-hidden="true"
                className="size-4"
                icon={ArrowLeft02}
              />
            </Button>
          ) : null}
          <div className="min-w-0 flex-1">
            <RepositoryBreadcrumb
              items={segments.map((segment) => ({
                label: segment.label,
                link:
                  collectionHref &&
                  (segment.type === 'root' || segment.type === 'folder') ? (
                    <Link
                      to={collectionHref}
                      search={{
                        path: segment.type === 'folder' ? segment.path : undefined,
                        locale,
                      }}
                    >
                      {segment.label}
                    </Link>
                  ) : undefined,
              }))}
            />
          </div>
        </div>
      </RepositoryPageHeader>

      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>还没保存</AlertDialogTitle>
            <AlertDialogDescription>
              当前内容有未保存的更改，要先保存吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={() => {
                setLeaveOpen(false)
                leave()
              }}
              variant="outline"
            >
              不保存
            </AlertDialogAction>
            <AlertDialogAction
              disabled={saving}
              onClick={() => {
                setLeaveOpen(false)
                onSave?.()
              }}
            >
              保存并返回
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}