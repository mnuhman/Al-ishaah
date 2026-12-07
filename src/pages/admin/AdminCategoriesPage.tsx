import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FolderPlus, Loader2, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import {
  deleteCategory,
  listAllCategories,
  saveCategory,
  seedDefaultCategories,
  type CategoryInput,
} from "@/services/categories.service";
import { categoryFormSchema, type CategoryFormValues } from "@/schemas/writing";
import type { Category } from "@/types";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export function AdminCategoriesPage() {
  useDocumentTitle("Categories");
  const { refresh } = useCategories();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seedOpen, setSeedOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: "", nameMl: "", description: "", isActive: true, sortOrder: 0 },
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await listAllCategories());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: "",
      nameMl: "",
      description: "",
      isActive: true,
      sortOrder: categories.length > 0 ? Math.max(...categories.map((item) => item.sortOrder)) + 1 : 0,
    });
    setDialogOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    form.reset({
      name: category.name,
      nameMl: category.nameMl,
      description: category.description,
      isActive: category.isActive,
      sortOrder: category.sortOrder,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    setSaving(true);
    try {
      const input: CategoryInput = {
        id: editing?.id,
        name: values.name.trim(),
        nameMl: values.nameMl.trim(),
        description: values.description.trim(),
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      };
      await saveCategory(input);
      toast.success(editing ? "Category updated." : "Category created.");
      setDialogOpen(false);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      toast.success("Category deleted.");
      setDeleteTarget(null);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const result = await seedDefaultCategories();
      toast.success(result.created > 0 ? `${result.created} default categories created.` : "All default categories already exist.");
      setSeedOpen(false);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Library structure"
        title="Categories"
        description="Organise the library by literary form. Deactivated categories are hidden from new submissions but existing writings keep their label."
        actions={
          <>
            <Button variant="outline" onClick={() => setSeedOpen(true)}>
              <FolderPlus />
              Add default set
            </Button>
            <Button onClick={openCreate}>
              <Plus />
              New category
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Create your first category, or add the standard literary categories used by the library."
          actionLabel="Add default categories"
          onAction={() => setSeedOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Malayalam</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{category.name}</p>
                    <p className="text-[11px] text-muted-foreground">{category.slug}</p>
                  </TableCell>
                  <TableCell className="font-malayalam text-sm">{category.nameMl || "—"}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">{category.description || "—"}</TableCell>
                  <TableCell className="text-sm tabular-nums">{category.sortOrder}</TableCell>
                  <TableCell>
                    <Badge variant={category.isActive ? "green" : "slate"}>{category.isActive ? "Active" : "Inactive"}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDate(category.updatedAt)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(category)} aria-label={`Edit ${category.name}`}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(category)}
                        aria-label={`Delete ${category.name}`}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit category" : "New category"}</DialogTitle>
            <DialogDescription>
              Categories appear on the public site and in the submission form. The slug is generated from the English name.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category-name">English name</Label>
                <Input id="category-name" {...form.register("name")} />
                {form.formState.errors.name && <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category-name-ml">Malayalam name</Label>
                <Input id="category-name-ml" className="font-malayalam" {...form.register("nameMl")} />
                {form.formState.errors.nameMl && <p className="text-xs text-red-600">{form.formState.errors.nameMl.message}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category-description">Description</Label>
              <Textarea id="category-description" rows={3} placeholder="A short description shown on the category page." {...form.register("description")} />
              {form.formState.errors.description && <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category-order">Sort order</Label>
                <Input id="category-order" type="number" min={0} max={999} {...form.register("sortOrder", { valueAsNumber: true })} />
                {form.formState.errors.sortOrder && <p className="text-xs text-red-600">{form.formState.errors.sortOrder.message}</p>}
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-sm font-medium">Active</p>
                  <p className="text-[11px] text-muted-foreground">Available for new submissions.</p>
                </div>
                <Switch checked={form.watch("isActive")} onCheckedChange={(checked) => form.setValue("isActive", checked)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="animate-spin" />}
                {saving ? "Saving…" : editing ? "Save changes" : "Create category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this category?"
        description={`“${deleteTarget?.name ?? "This category"}” will be removed permanently. Categories that are still referenced by writings cannot be deleted; deactivate them instead.`}
        confirmLabel="Delete category"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={seedOpen}
        onOpenChange={setSeedOpen}
        title="Add the default category set?"
        description="This creates the standard literary categories used by the library: Poetry, Short Story, Essay, Travelogue, Memoir, Speech, Book Review, Article, Islamic Literature, Translation, Research Writing and Other. Existing categories are not changed."
        confirmLabel="Add categories"
        loading={seeding}
        onConfirm={() => void handleSeed()}
      />
    </div>
  );
}
