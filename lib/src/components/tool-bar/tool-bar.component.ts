import {Component, EventEmitter, Input, Output, signal, ViewEncapsulation} from '@angular/core';
import {CopyCutFileAction, FileStats, FileSystemAction, LinkedPath, ViewType} from '../../models';

export interface PathMenuItem {
    name: string;
    path: string;
}

@Component({
    selector: 'tool-bar',
    templateUrl: './tool-bar.component.html',
    styleUrls: ['./tool-bar.component.scss'],
    encapsulation: ViewEncapsulation.None,
    standalone: false,
})
export class ToolBarComponent {

    private _linkedPath: LinkedPath;
    private _basename = '';

    readonly pathMenuItems = signal<PathMenuItem[]>([]);

    @Input()
    path: string;

    @Output()
    pathChange = new EventEmitter<string>;

    get linkedPath(): LinkedPath {
        return this._linkedPath;
    }

    @Input()
    set linkedPath(linkedPath: LinkedPath) {
        this._linkedPath = linkedPath;
        const path = linkedPath.name;

        let elementName: string;
        this.pathMenuItems.set([]);

        let pathElements = path.split('/');
        let basename = pathElements.pop();
        if (basename === ''){
            basename = 'Home';

        } else {
            const pathMenuItems = [];
            do {
                const elementPath = pathElements.join('/');
                pathElements = elementPath.split('/');
                elementName = pathElements.pop();
                pathMenuItems.push({name: elementName == '' ? 'Home' : elementName, path: elementPath === '' ? '/' : elementPath});
            } while (elementName !== '');

            this.pathMenuItems.set(pathMenuItems);
        }
        this._basename = basename;
    }

    @Output()
    linkedPathChange = new EventEmitter<LinkedPath>();

    @Input()
    fileStats: FileStats;

    @Input()
    copyCutFileAction: CopyCutFileAction;

    @Output()
    copyCutFileActionChange = new EventEmitter<CopyCutFileAction>();

    @Input()
    selectedFile: FileStats;

    @Input()
    renameInProgress: FileStats;

    @Output()
    renameInProgressChange = new EventEmitter<FileStats>();

    @Output()
    fileSystemAction = new EventEmitter<FileSystemAction>();


    @Input()
    viewType: ViewType;

    @Output()
    viewTypeChange = new EventEmitter<ViewType>();

    get basename(): string {
        return this._basename;
    }

    onBackClick(): void {
        if (this._linkedPath.previous) {
            this.linkedPathChange.emit(this.linkedPath.previous);
        }
    }

    onForwardClick(): void {
        if (this._linkedPath.next) {
            this.linkedPathChange.emit(this.linkedPath.next);
        }
    }

    onNewFile(): void {
        this.fileSystemAction.emit(new FileSystemAction({path: this.fileStats.path, type: 'NEW_FILE'}));
    }

    onNewFolder(): void {
        this.fileSystemAction.emit(new FileSystemAction({path: this.fileStats.path, type: 'NEW_FOLDER'}));
    }

    downloadFile(): void {
        this.fileSystemAction.emit(new FileSystemAction({fileStats: this.selectedFile, type: 'DOWNLOAD'}));
    }

    renameFile(): void {
        this.renameInProgressChange.emit(this.selectedFile);
    }

    deleteFile(): void {
        this.fileSystemAction.emit(new FileSystemAction({fileStats: this.selectedFile, type: 'DELETE'}));
    }

    cutFile(): void {
        this.copyCutFileActionChange.emit(new CopyCutFileAction({fileStats: this.selectedFile, type: 'CUT'}));
    }

    copyFile(): void {
        if (this.selectedFile.type === 'file') {
            this.copyCutFileActionChange.emit(new CopyCutFileAction({fileStats: this.selectedFile, type: 'COPY'}));
        }
    }

    pasteFile(): void {
        if (this.copyCutFileAction != null) {
            this.copyCutFileActionChange.emit(new CopyCutFileAction({fileStats: this.fileStats, type: 'PASTE'}));
        }
    }

    onPathMenuItemClick(pathMenuItem: PathMenuItem) {
        this.pathChange.emit(pathMenuItem.path);
    }

    onSelectListView(): void {
        if (this.viewType !== ViewType.LIST_VIEW_TYPE) {
            this.viewTypeChange.emit(ViewType.LIST_VIEW_TYPE)
        }
    }

    onSelectIconView(): void {
        if (this.viewType !== ViewType.ICON_VIEW_TYPE) {
            this.viewTypeChange.emit(ViewType.ICON_VIEW_TYPE)
        }
    }

    protected readonly ViewType = ViewType;
}
