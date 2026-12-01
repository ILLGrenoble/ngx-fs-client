import {Component, Inject, OnDestroy, OnInit, signal} from '@angular/core';
import {MAT_DIALOG_DATA, MatDialogRef} from "@angular/material/dialog";
import {FileStats, FileSystemAction, FileUpload, UploadData, UploadProgress} from "../../../models";
import {
    catchError,
    concatMap,
    EMPTY,
    from,
    map,
    of,
    Subject,
    takeUntil, tap,
} from 'rxjs';
import {NgxFileSystemService} from "../../../services";

@Component({
    selector: 'file-upload-dialog',
    templateUrl: './file-upload-dialog.component.html',
    styleUrls: ['./file-upload-dialog.component.scss'],
    standalone: false,
})
export class FileUploadDialogComponent implements OnInit, OnDestroy {

    private readonly _files: FileList;
    private readonly _path: string;
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _fileSystemService: NgxFileSystemService;

    readonly fileUploads = signal<FileUpload[]>([]);
    readonly completed = signal<boolean>(false);
    readonly cancelled = signal<boolean>(false);

    get path(): string {
        return this._path;
    }

    constructor(public dialogRef: MatDialogRef<FileUploadDialogComponent>,
                @Inject(MAT_DIALOG_DATA) data: {
                    files: FileList,
                    path: string,
                    fileSystemService: NgxFileSystemService}) {
        this._files = data.files;
        this._path = data.path;
        this._fileSystemService = data.fileSystemService;
    }

    ngOnInit(): void {
        const fileUploads = [];
        for (let i = 0; i < this._files.length; i++) {
            const file = this._files[i];
            const fileUpload = new FileUpload({
                file: file,
                uploadPath: this._path
            });

            fileUploads.push(fileUpload)
        }
        this.fileUploads.set(fileUploads);

        let currentUpload: UploadProgress = null;
        from(fileUploads).pipe(
            concatMap(fileUpload => {
                const chunks = fileUpload.createChunks();
                return from(chunks).pipe(
                    concatMap(fileUploadChunk => {
                        return from(this._getFileContent(fileUploadChunk.blob)).pipe(
                            map(content => ({content, chunk: fileUploadChunk.chunkIndex, name: fileUploadChunk.fileName, format: 'base64', type: 'file'} as UploadData)),
                            map(uploadData => ({fileUploadChunk: fileUploadChunk, uploadData}))
                        )
                    }),
                    concatMap(({fileUploadChunk, uploadData}) => {
                        const path = fileUploadChunk.uploadPath;
                        if (fileUpload.error()) {
                            return EMPTY;
                        }

                        return this._fileSystemService.uploadFileWithProgress(path, uploadData).pipe(
                            concatMap(uploadProgress => {
                                if (uploadProgress.fileStats) {
                                    fileUploadChunk.progress = 100;

                                    if (fileUpload.progress() === 100) {
                                        currentUpload = null;
                                        return of({fileUpload, fileStats: uploadProgress.fileStats})

                                    } else {
                                        currentUpload = uploadProgress;
                                        return EMPTY;
                                    }
                                } else {
                                    fileUploadChunk.progress = uploadProgress.progress;
                                    return EMPTY;
                                }
                            }),
                            catchError(error => {
                                fileUpload.progress.set(100);
                                fileUpload.error.set(error.statusText);
                                return EMPTY;
                            })
                        );
                    }),
                    takeUntil(this._destroy$),
                );
            }),
            takeUntil(this._destroy$),

        ).subscribe({
            next: ({fileUpload, fileStats}) => {
                this.completed.set(this.fileUploads().find(fileUpload => fileUpload.progress() !== 100) == null);
            },
            complete: () => {
                if (this.cancelled() && currentUpload) {
                    this._fileSystemService.deleteFileOrFolder(currentUpload.fileStats).subscribe(_ => {})
                }
            }
        });

    }


    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    private _getFileContent(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const fileReader = new FileReader();
            fileReader.onerror = (error) => {
                fileReader.abort();
                reject(`Failed to read file content: ${error}`);
            }
            fileReader.onload = () => {
                resolve((fileReader.result as string).split(',')[1]);
            }

            fileReader.readAsDataURL(blob);
        })
    }

    public onCancel(): void {
        this.cancelled.set(true);
        this._destroy$.next(true);
    }
}
